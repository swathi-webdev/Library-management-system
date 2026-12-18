"""Direct parameterized SQL queries for Master tables (departments, designations, categories)."""

from typing import Optional

from app.core.database import get_db_connection


def get_setup_overview() -> dict:
    """Query active master and catalog readiness counts directly from MySQL."""
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute("SELECT COUNT(*) AS cnt FROM departments WHERE is_active = 1")
            departments_count = int(cursor.fetchone()["cnt"])

            cursor.execute("SELECT COUNT(*) AS cnt FROM designations WHERE is_active = 1")
            designations_count = int(cursor.fetchone()["cnt"])

            cursor.execute("SELECT COUNT(*) AS cnt FROM book_categories WHERE is_active = 1")
            categories_count = int(cursor.fetchone()["cnt"])

            cursor.execute("SELECT COUNT(*) AS cnt FROM books")
            books_count = int(cursor.fetchone()["cnt"])

            cursor.execute("SELECT COUNT(*) AS cnt FROM members WHERE membership_status = 'active'")
            active_members_count = int(cursor.fetchone()["cnt"])

            return {
                "departments_count": departments_count,
                "designations_count": designations_count,
                "categories_count": categories_count,
                "books_count": books_count,
                "active_members_count": active_members_count,
            }
        finally:
            cursor.close()


# -------------------- Departments Master --------------------


def list_departments(
    active_only: bool = False,
    program_level: Optional[str] = None,
) -> list[dict]:
    """List department/course masters with member usage count, optionally filtered by program level."""
    where_clauses: list[str] = []
    params: list[object] = []

    if active_only:
        where_clauses.append("d.is_active = 1")
    if program_level:
        where_clauses.append("d.program_level = %s")
        params.append(program_level)

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""
    query = f"""
        SELECT
            d.department_id,
            d.name,
            d.program_level,
            d.code,
            d.description,
            d.is_active,
            d.created_at,
            d.updated_at,
            (
                SELECT COUNT(*)
                FROM members m
                WHERE LOWER(m.department) = LOWER(d.name)
            ) AS member_count
        FROM departments d
        {where_sql}
        ORDER BY FIELD(d.program_level, 'UG', 'PG', 'PhD', 'Diploma', 'Faculty', 'Other'), d.name ASC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, tuple(params))
            rows = cursor.fetchall()
            for row in rows:
                row["is_active"] = bool(row["is_active"])
            return rows
        finally:
            cursor.close()


def get_department_by_id(department_id: int) -> Optional[dict]:
    """Fetch a single department master by primary key."""
    query = """
        SELECT
            d.department_id,
            d.name,
            d.program_level,
            d.code,
            d.description,
            d.is_active,
            d.created_at,
            d.updated_at,
            (
                SELECT COUNT(*)
                FROM members m
                WHERE LOWER(m.department) = LOWER(d.name)
            ) AS member_count
        FROM departments d
        WHERE d.department_id = %s
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (department_id,))
            row = cursor.fetchone()
            if row is not None:
                row["is_active"] = bool(row["is_active"])
            return row
        finally:
            cursor.close()


def find_department_duplicate(name: str, code: Optional[str], exclude_id: Optional[int] = None) -> Optional[dict]:
    """Check whether another department already uses the given name or code."""
    where_parts = ["LOWER(name) = LOWER(%s)"]
    params: list[object] = [name]
    if code:
        where_parts.append("UPPER(code) = UPPER(%s)")
        params.append(code)

    condition = f"({' OR '.join(where_parts)})"
    if exclude_id is not None:
        condition += " AND department_id != %s"
        params.append(exclude_id)

    query = f"SELECT department_id, name, code FROM departments WHERE {condition} LIMIT 1"
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, tuple(params))
            return cursor.fetchone()
        finally:
            cursor.close()


def create_department(data: dict) -> int:
    """Insert a new department/course master row."""
    query = """
        INSERT INTO departments (name, program_level, code, description, is_active)
        VALUES (%s, %s, %s, %s, %s)
    """
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(
                query,
                (
                    data["name"],
                    data.get("program_level", "UG"),
                    data.get("code"),
                    data.get("description"),
                    int(data["is_active"]),
                ),
            )
            return cursor.lastrowid
        finally:
            cursor.close()


def update_department(department_id: int, data: dict) -> bool:
    """Update a department/course master row and sync renamed departments on members."""
    existing = get_department_by_id(department_id)
    if not existing:
        return False

    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(
                """
                UPDATE departments
                SET name = %s, program_level = %s, code = %s, description = %s, is_active = %s
                WHERE department_id = %s
                """,
                (
                    data["name"],
                    data.get("program_level", "UG"),
                    data.get("code"),
                    data.get("description"),
                    int(data["is_active"]),
                    department_id,
                ),
            )
            # Keep existing member records aligned if the department name was corrected
            if existing["name"].lower() != data["name"].lower():
                cursor.execute(
                    "UPDATE members SET department = %s WHERE LOWER(department) = LOWER(%s)",
                    (data["name"], existing["name"]),
                )
            return True
        finally:
            cursor.close()


def delete_department(department_id: int) -> bool:
    """Delete an unused department master row."""
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute("DELETE FROM departments WHERE department_id = %s", (department_id,))
            return cursor.rowcount > 0
        finally:
            cursor.close()


# -------------------- Designations Master --------------------


def list_designations(active_only: bool = False) -> list[dict]:
    """List designation masters with member usage count."""
    where_sql = "WHERE dg.is_active = 1" if active_only else ""
    query = f"""
        SELECT
            dg.designation_id,
            dg.name,
            dg.program_level,
            dg.max_books_allowed,
            dg.loan_days,
            dg.is_active,
            dg.created_at,
            dg.updated_at,
            (
                SELECT COUNT(*)
                FROM members m
                WHERE LOWER(m.designation) = LOWER(dg.name)
            ) AS member_count
        FROM designations dg
        {where_sql}
        ORDER BY dg.name ASC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query)
            rows = cursor.fetchall()
            for row in rows:
                row["is_active"] = bool(row["is_active"])
            return rows
        finally:
            cursor.close()


def get_designation_by_id(designation_id: int) -> Optional[dict]:
    """Fetch a single designation master by primary key."""
    query = """
        SELECT
            dg.designation_id,
            dg.name,
            dg.program_level,
            dg.max_books_allowed,
            dg.loan_days,
            dg.is_active,
            dg.created_at,
            dg.updated_at,
            (
                SELECT COUNT(*)
                FROM members m
                WHERE LOWER(m.designation) = LOWER(dg.name)
            ) AS member_count
        FROM designations dg
        WHERE dg.designation_id = %s
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (designation_id,))
            row = cursor.fetchone()
            if row is not None:
                row["is_active"] = bool(row["is_active"])
            return row
        finally:
            cursor.close()


def find_designation_by_name(name: str, exclude_id: Optional[int] = None) -> Optional[dict]:
    """Check whether another designation already uses the given name."""
    query = "SELECT designation_id, name FROM designations WHERE LOWER(name) = LOWER(%s)"
    params: list[object] = [name]
    if exclude_id is not None:
        query += " AND designation_id != %s"
        params.append(exclude_id)
    query += " LIMIT 1"

    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, tuple(params))
            return cursor.fetchone()
        finally:
            cursor.close()


def create_designation(data: dict) -> int:
    """Insert a new designation master row."""
    query = """
        INSERT INTO designations (name, program_level, max_books_allowed, loan_days, is_active)
        VALUES (%s, %s, %s, %s, %s)
    """
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(
                query,
                (
                    data["name"],
                    data["program_level"],
                    data["max_books_allowed"],
                    data["loan_days"],
                    int(data["is_active"]),
                ),
            )
            return cursor.lastrowid
        finally:
            cursor.close()


def update_designation(designation_id: int, data: dict) -> bool:
    """Update a designation master row and sync renamed designations on members."""
    existing = get_designation_by_id(designation_id)
    if not existing:
        return False

    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(
                """
                UPDATE designations
                SET name = %s,
                    program_level = %s,
                    max_books_allowed = %s,
                    loan_days = %s,
                    is_active = %s
                WHERE designation_id = %s
                """,
                (
                    data["name"],
                    data["program_level"],
                    data["max_books_allowed"],
                    data["loan_days"],
                    int(data["is_active"]),
                    designation_id,
                ),
            )
            if existing["name"].lower() != data["name"].lower():
                cursor.execute(
                    "UPDATE members SET designation = %s WHERE LOWER(designation) = LOWER(%s)",
                    (data["name"], existing["name"]),
                )
            return True
        finally:
            cursor.close()


def delete_designation(designation_id: int) -> bool:
    """Delete an unused designation master row."""
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute("DELETE FROM designations WHERE designation_id = %s", (designation_id,))
            return cursor.rowcount > 0
        finally:
            cursor.close()


# -------------------- Book Categories Master --------------------


def list_categories(active_only: bool = False) -> list[dict]:
    """List book category masters with catalog book usage count."""
    where_sql = "WHERE bc.is_active = 1" if active_only else ""
    query = f"""
        SELECT
            bc.category_id,
            bc.name,
            bc.shelf_prefix,
            bc.description,
            bc.is_active,
            bc.created_at,
            bc.updated_at,
            (
                SELECT COUNT(*)
                FROM books b
                WHERE LOWER(b.category) = LOWER(bc.name)
            ) AS book_count
        FROM book_categories bc
        {where_sql}
        ORDER BY bc.name ASC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query)
            rows = cursor.fetchall()
            for row in rows:
                row["is_active"] = bool(row["is_active"])
            return rows
        finally:
            cursor.close()


def get_category_by_id(category_id: int) -> Optional[dict]:
    """Fetch a single book category master by primary key."""
    query = """
        SELECT
            bc.category_id,
            bc.name,
            bc.shelf_prefix,
            bc.description,
            bc.is_active,
            bc.created_at,
            bc.updated_at,
            (
                SELECT COUNT(*)
                FROM books b
                WHERE LOWER(b.category) = LOWER(bc.name)
            ) AS book_count
        FROM book_categories bc
        WHERE bc.category_id = %s
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (category_id,))
            row = cursor.fetchone()
            if row is not None:
                row["is_active"] = bool(row["is_active"])
            return row
        finally:
            cursor.close()


def find_category_by_name(name: str, exclude_id: Optional[int] = None) -> Optional[dict]:
    """Check whether another book category already uses the given name."""
    query = "SELECT category_id, name FROM book_categories WHERE LOWER(name) = LOWER(%s)"
    params: list[object] = [name]
    if exclude_id is not None:
        query += " AND category_id != %s"
        params.append(exclude_id)
    query += " LIMIT 1"

    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, tuple(params))
            return cursor.fetchone()
        finally:
            cursor.close()


def create_category(data: dict) -> int:
    """Insert a new book category master row."""
    query = """
        INSERT INTO book_categories (name, shelf_prefix, description, is_active)
        VALUES (%s, %s, %s, %s)
    """
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(
                query,
                (
                    data["name"],
                    data.get("shelf_prefix"),
                    data.get("description"),
                    int(data["is_active"]),
                ),
            )
            return cursor.lastrowid
        finally:
            cursor.close()


def update_category(category_id: int, data: dict) -> bool:
    """Update a book category master row and sync renamed categories on books."""
    existing = get_category_by_id(category_id)
    if not existing:
        return False

    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(
                """
                UPDATE book_categories
                SET name = %s, shelf_prefix = %s, description = %s, is_active = %s
                WHERE category_id = %s
                """,
                (
                    data["name"],
                    data.get("shelf_prefix"),
                    data.get("description"),
                    int(data["is_active"]),
                    category_id,
                ),
            )
            if existing["name"].lower() != data["name"].lower():
                cursor.execute(
                    "UPDATE books SET category = %s WHERE LOWER(category) = LOWER(%s)",
                    (data["name"], existing["name"]),
                )
            return True
        finally:
            cursor.close()


def delete_category(category_id: int) -> bool:
    """Delete an unused book category master row."""
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute("DELETE FROM book_categories WHERE category_id = %s", (category_id,))
            return cursor.rowcount > 0
        finally:
            cursor.close()
