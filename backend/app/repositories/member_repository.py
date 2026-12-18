"""Direct parameterized SQL queries for the members table and member history."""

from typing import Optional

from app.core.database import get_db_connection


def list_members(
    search: Optional[str] = None,
    membership_status: Optional[str] = None,
    program_level: Optional[str] = None,
    department: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> tuple[list[dict], int]:
    """Return paginated members with program/department filters, loan counts, and fine balances."""
    where_clauses: list[str] = []
    params: list[object] = []

    if search:
        like_pattern = f"%{search.strip()}%"
        where_clauses.append(
            "(m.full_name LIKE %s OR m.email LIKE %s OR m.phone_number LIKE %s "
            "OR m.department LIKE %s OR COALESCE(m.designation, '') LIKE %s OR CAST(m.member_id AS CHAR) LIKE %s)"
        )
        params.extend(
            [like_pattern, like_pattern, like_pattern, like_pattern, like_pattern, like_pattern]
        )

    if membership_status:
        where_clauses.append("m.membership_status = %s")
        params.append(membership_status)

    if program_level:
        where_clauses.append("m.program_level = %s")
        params.append(program_level)

    if department:
        where_clauses.append("m.department = %s")
        params.append(department.strip())

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    # Count total matching rows first so the UI can render accurate pagination controls
    count_query = f"""
        SELECT COUNT(*) AS total_count
        FROM members m
        {where_sql}
    """

    # Compute SQL OFFSET from 1-based page number; outstanding_fine subtracts paid fines
    # from assessed returned fines + live ₹5/day accrued fines on overdue active loans.
    offset = (page - 1) * page_size
    data_query = f"""
        SELECT
            m.member_id,
            m.full_name,
            m.email,
            m.phone_number,
            m.program_level,
            m.department,
            m.designation,
            m.address,
            m.registration_date,
            m.membership_status,
            m.created_at,
            m.updated_at,
            (
                SELECT COUNT(*)
                FROM book_issues bi
                WHERE bi.member_id = m.member_id AND bi.status = 'issued'
            ) AS active_issues_count,
            GREATEST(
                COALESCE(
                    (
                        SELECT SUM(
                            CASE
                                WHEN bi.status = 'returned' THEN bi.fine_amount
                                WHEN bi.status = 'issued' AND CURDATE() > bi.return_due_date
                                    THEN DATEDIFF(CURDATE(), bi.return_due_date) * 5.00
                                ELSE 0.00
                            END
                        )
                        FROM book_issues bi
                        WHERE bi.member_id = m.member_id
                    ),
                    0.00
                ) - COALESCE(
                    (
                        SELECT SUM(fp.amount_paid)
                        FROM fine_payments fp
                        WHERE fp.member_id = m.member_id
                    ),
                    0.00
                ),
                0.00
            ) AS outstanding_fine
        FROM members m
        {where_sql}
        ORDER BY m.member_id DESC
        LIMIT %s OFFSET %s
    """

    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(count_query, tuple(params))
            total_count = int(cursor.fetchone()["total_count"])

            cursor.execute(data_query, tuple(params) + (page_size, offset))
            rows = cursor.fetchall()
            return rows, total_count
        finally:
            cursor.close()


def get_distinct_departments(
    program_level: Optional[str] = None,
    membership_status: Optional[str] = None,
) -> list[str]:
    """Return sorted distinct departments optionally scoped by program_level and status."""
    where_clauses: list[str] = []
    params: list[object] = []

    if program_level:
        where_clauses.append("program_level = %s")
        params.append(program_level)

    if membership_status:
        where_clauses.append("membership_status = %s")
        params.append(membership_status)

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""
    query = f"""
        SELECT DISTINCT department
        FROM members
        {where_sql}
        ORDER BY department ASC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, tuple(params))
            return [row["department"] for row in cursor.fetchall()]
        finally:
            cursor.close()


def get_member_by_id(member_id: int) -> Optional[dict]:
    """Fetch a single member record with active loan counts and fine totals."""
    query = """
        SELECT
            m.member_id,
            m.full_name,
            m.email,
            m.phone_number,
            m.program_level,
            m.department,
            m.designation,
            m.address,
            m.registration_date,
            m.membership_status,
            m.created_at,
            m.updated_at,
            (
                SELECT COUNT(*)
                FROM book_issues bi
                WHERE bi.member_id = m.member_id AND bi.status = 'issued'
            ) AS active_issues_count,
            COALESCE(
                (
                    SELECT SUM(
                        CASE
                            WHEN bi.status = 'returned' THEN bi.fine_amount
                            WHEN bi.status = 'issued' AND CURDATE() > bi.return_due_date
                                THEN DATEDIFF(CURDATE(), bi.return_due_date) * 5.00
                            ELSE 0.00
                        END
                    )
                    FROM book_issues bi
                    WHERE bi.member_id = m.member_id
                ),
                0.00
            ) AS total_fines_assessed,
            COALESCE(
                (
                    SELECT SUM(fp.amount_paid)
                    FROM fine_payments fp
                    WHERE fp.member_id = m.member_id
                ),
                0.00
            ) AS total_fines_paid
        FROM members m
        WHERE m.member_id = %s
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (member_id,))
            row = cursor.fetchone()
            if row is not None:
                assessed = row["total_fines_assessed"]
                paid = row["total_fines_paid"]
                row["outstanding_fine"] = max(assessed - paid, 0)
            return row
        finally:
            cursor.close()


def get_member_borrowing_history(member_id: int) -> list[dict]:
    """Fetch all issue and return records for a member along with fine/payment balances."""
    query = """
        SELECT
            bi.issue_id,
            bi.book_id,
            b.title AS book_title,
            b.isbn AS book_isbn,
            bi.issue_date,
            bi.return_due_date,
            bi.actual_return_date,
            bi.status,
            CASE
                WHEN bi.status = 'returned' THEN bi.fine_amount
                WHEN bi.status = 'issued' AND CURDATE() > bi.return_due_date
                    THEN DATEDIFF(CURDATE(), bi.return_due_date) * 5.00
                ELSE 0.00
            END AS fine_amount,
            COALESCE(fp_sum.total_paid, 0.00) AS amount_paid
        FROM book_issues bi
        INNER JOIN books b ON b.book_id = bi.book_id
        LEFT JOIN (
            SELECT issue_id, SUM(amount_paid) AS total_paid
            FROM fine_payments
            GROUP BY issue_id
        ) fp_sum ON fp_sum.issue_id = bi.issue_id
        WHERE bi.member_id = %s
        ORDER BY bi.issue_id DESC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (member_id,))
            rows = cursor.fetchall()
            for row in rows:
                row["balance_due"] = max(row["fine_amount"] - row["amount_paid"], 0)
            return rows
        finally:
            cursor.close()


def get_member_by_email(email: str) -> Optional[dict]:
    """Fetch a member by email address to enforce unique emails."""
    query = """
        SELECT member_id, full_name, email
        FROM members
        WHERE LOWER(email) = LOWER(%s)
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (email,))
            return cursor.fetchone()
        finally:
            cursor.close()


def create_member(member_data: dict) -> int:
    """Insert a new member record and return the generated member_id."""
    query = """
        INSERT INTO members (
            full_name,
            email,
            phone_number,
            program_level,
            department,
            designation,
            address,
            registration_date,
            membership_status
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
    """
    params = (
        member_data["full_name"],
        member_data["email"],
        member_data["phone_number"],
        member_data["program_level"],
        member_data["department"],
        member_data.get("designation"),
        member_data.get("address"),
        member_data["registration_date"],
        member_data["membership_status"],
    )
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(query, params)
            return cursor.lastrowid
        finally:
            cursor.close()


def update_member(member_id: int, member_data: dict) -> bool:
    """Update an existing member record by member_id."""
    query = """
        UPDATE members
        SET
            full_name = %s,
            email = %s,
            phone_number = %s,
            program_level = %s,
            department = %s,
            designation = %s,
            address = %s,
            registration_date = %s,
            membership_status = %s
        WHERE member_id = %s
    """
    params = (
        member_data["full_name"],
        member_data["email"],
        member_data["phone_number"],
        member_data["program_level"],
        member_data["department"],
        member_data.get("designation"),
        member_data.get("address"),
        member_data["registration_date"],
        member_data["membership_status"],
        member_id,
    )
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(query, params)
            return cursor.rowcount > 0
        finally:
            cursor.close()


def count_active_issues_for_member(member_id: int) -> int:
    """Count currently unreturned books borrowed by this member."""
    query = """
        SELECT COUNT(*) AS active_count
        FROM book_issues
        WHERE member_id = %s AND status = 'issued'
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (member_id,))
            return int(cursor.fetchone()["active_count"])
        finally:
            cursor.close()


def count_total_issues_for_member(member_id: int) -> int:
    """Count all borrowing records referencing this member."""
    query = """
        SELECT COUNT(*) AS total_count
        FROM book_issues
        WHERE member_id = %s
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (member_id,))
            return int(cursor.fetchone()["total_count"])
        finally:
            cursor.close()


def delete_member(member_id: int) -> bool:
    """Delete a member record by member_id."""
    query = "DELETE FROM members WHERE member_id = %s"
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(query, (member_id,))
            return cursor.rowcount > 0
        finally:
            cursor.close()
