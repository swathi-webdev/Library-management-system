"""Initialize the MySQL database schema, apply safe column upgrades, and load seed records."""

from pathlib import Path
import sys

import mysql.connector

# Ensure `backend` is on sys.path when executed directly as `python scripts/init_db.py`
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings


def split_sql_statements(sql_content: str) -> list[str]:
    """Split a SQL script into individual non-empty statements, stripping line comments."""
    cleaned_lines = [
        line for line in sql_content.splitlines() if not line.strip().startswith("--")
    ]
    cleaned_sql = "\n".join(cleaned_lines)
    return [stmt.strip() for stmt in cleaned_sql.split(";") if stmt.strip()]


def run_sql_file(cursor, file_path: Path) -> int:
    """Execute every SQL statement in a file and return the count executed."""
    sql_content = file_path.read_text(encoding="utf-8")
    statements = split_sql_statements(sql_content)
    for statement in statements:
        cursor.execute(statement)
    return len(statements)


def ensure_member_department_columns(cursor, database_name: str) -> None:
    """Add program_level and department columns to existing members tables if missing."""
    cursor.execute(
        """
        SELECT COLUMN_NAME
        FROM information_schema.columns
        WHERE table_schema = %s AND table_name = 'members'
        """,
        (database_name,),
    )
    existing_columns = {row[0] for row in cursor.fetchall()}

    if "program_level" not in existing_columns:
        cursor.execute(
            """
            ALTER TABLE members
            ADD COLUMN program_level ENUM('UG', 'PG', 'PhD', 'Diploma', 'Faculty', 'Other') NOT NULL DEFAULT 'UG'
            AFTER phone_number
            """
        )
    else:
        cursor.execute(
            """
            ALTER TABLE members
            MODIFY COLUMN program_level ENUM('UG', 'PG', 'PhD', 'Diploma', 'Faculty', 'Other') NOT NULL DEFAULT 'UG'
            """
        )
    if "department" not in existing_columns:
        cursor.execute(
            """
            ALTER TABLE members
            ADD COLUMN department VARCHAR(100) NOT NULL DEFAULT 'General'
            AFTER program_level
            """
        )
    if "designation" not in existing_columns:
        cursor.execute(
            """
            ALTER TABLE members
            ADD COLUMN designation VARCHAR(100) NULL
            AFTER department
            """
        )

    cursor.execute(
        """
        SELECT COUNT(*)
        FROM information_schema.statistics
        WHERE table_schema = %s AND table_name = 'members' AND index_name = 'idx_members_program_dept'
        """,
        (database_name,),
    )
    if cursor.fetchone()[0] == 0:
        cursor.execute("CREATE INDEX idx_members_program_dept ON members (program_level, department)")

    # Backfill seeded sample rows if they still have the old generic department names
    sample_updates = [
        ("UG", "B.Sc Computer Science", "UG Student", "aarav.sharma@college.edu"),
        ("PG", "M.Sc Computer Science", "PG Student", "priya.nair@college.edu"),
        ("UG", "B.Com", "UG Student", "rohan.verma@college.edu"),
        ("PG", "M.Sc Mathematics", "PG Student", "meera.krishnan@college.edu"),
    ]
    for level, dept, desig, email in sample_updates:
        cursor.execute(
            """
            UPDATE members
            SET program_level = %s,
                department = %s,
                designation = COALESCE(designation, %s)
            WHERE email = %s
            """,
            (level, dept, desig, email),
        )


def ensure_departments_program_level(cursor, database_name: str) -> None:
    """Add program_level to departments and upgrade generic seeds to UG/PG degree courses."""
    cursor.execute(
        """
        SELECT COLUMN_NAME
        FROM information_schema.columns
        WHERE table_schema = %s AND table_name = 'departments'
        """,
        (database_name,),
    )
    existing_columns = {row[0] for row in cursor.fetchall()}

    if "program_level" not in existing_columns:
        cursor.execute(
            f"""
            ALTER TABLE {database_name}.departments
            ADD COLUMN program_level ENUM('UG', 'PG', 'PhD', 'Diploma', 'Faculty', 'Other') NOT NULL DEFAULT 'UG'
            AFTER name
            """
        )
    else:
        cursor.execute(
            f"""
            ALTER TABLE {database_name}.departments
            MODIFY COLUMN program_level ENUM('UG', 'PG', 'PhD', 'Diploma', 'Faculty', 'Other') NOT NULL DEFAULT 'UG'
            """
        )

    cursor.execute(
        f"""
        ALTER TABLE {database_name}.designations
        MODIFY COLUMN program_level ENUM('UG', 'PG', 'PhD', 'Diploma', 'Faculty', 'Other') NOT NULL DEFAULT 'UG'
        """
    )

    cursor.execute(
        """
        SELECT COUNT(*)
        FROM information_schema.statistics
        WHERE table_schema = %s AND table_name = 'departments' AND index_name = 'idx_departments_level'
        """,
        (database_name,),
    )
    if cursor.fetchone()[0] == 0:
        cursor.execute(
            f"CREATE INDEX idx_departments_level ON {database_name}.departments (program_level)"
        )

    # Migrate any remaining members off old generic names onto specific UG/PG degrees
    level_dept_migrations = [
        ("UG", "Computer Science", "B.Sc Computer Science"),
        ("PG", "Computer Science", "M.Sc Computer Science"),
        ("UG", "Commerce", "B.Com"),
        ("PG", "Commerce", "M.Com"),
        ("UG", "Mathematics", "B.Sc Mathematics"),
        ("PG", "Mathematics", "M.Sc Mathematics"),
        ("UG", "Physics", "B.Sc Physics"),
        ("PG", "Physics", "M.Sc Physics"),
        ("UG", "English Literature", "B.A English"),
        ("PG", "English Literature", "M.A English"),
    ]
    for level, old_dept, new_dept in level_dept_migrations:
        cursor.execute(
            f"""
            UPDATE {database_name}.members
            SET department = %s
            WHERE program_level = %s AND LOWER(department) = LOWER(%s)
            """,
            (new_dept, level, old_dept),
        )

    # Remove old generic seed departments if no members reference them
    cursor.execute(
        f"""
        DELETE d FROM {database_name}.departments d
        WHERE d.name IN ('Computer Science', 'Commerce', 'Mathematics', 'Physics', 'English Literature')
          AND NOT EXISTS (
              SELECT 1 FROM {database_name}.members m WHERE LOWER(m.department) = LOWER(d.name)
          )
        """
    )


def ensure_book_barcode_column(cursor, database_name: str) -> None:
    """Add unique barcode column to existing books tables and backfill LIB-XXXXXX codes."""
    cursor.execute(
        """
        SELECT COLUMN_NAME
        FROM information_schema.columns
        WHERE table_schema = %s AND table_name = 'books'
        """,
        (database_name,),
    )
    existing_columns = {row[0] for row in cursor.fetchall()}

    if "barcode" not in existing_columns:
        cursor.execute(
            """
            ALTER TABLE books
            ADD COLUMN barcode VARCHAR(50) NULL AFTER isbn,
            ADD CONSTRAINT uq_books_barcode UNIQUE (barcode)
            """
        )

    # Backfill any existing books missing a barcode using deterministic LIB-000001 format
    cursor.execute(
        f"""
        UPDATE {database_name}.books
        SET barcode = CONCAT('LIB-', LPAD(book_id, 6, '0'))
        WHERE barcode IS NULL OR TRIM(barcode) = ''
        """
    )


def initialize_database() -> None:
    """Create the database schema and insert initial sample books and members."""
    settings = get_settings()
    sql_dir = BACKEND_ROOT / "sql"

    connection = mysql.connector.connect(
        host=settings.mysql_host,
        port=settings.mysql_port,
        user=settings.mysql_user,
        password=settings.mysql_password,
    )
    try:
        cursor = connection.cursor()
        try:
            schema_count = run_sql_file(cursor, sql_dir / "database.sql")
            ensure_departments_program_level(cursor, settings.mysql_database)
            ensure_member_department_columns(cursor, settings.mysql_database)
            ensure_book_barcode_column(cursor, settings.mysql_database)
            seed_count = run_sql_file(cursor, sql_dir / "seed.sql")
            connection.commit()
            print(
                f"Database '{settings.mysql_database}' initialized successfully "
                f"({schema_count} schema statements, {seed_count} seed statements)."
            )
        finally:
            cursor.close()
    finally:
        connection.close()


if __name__ == "__main__":
    initialize_database()
