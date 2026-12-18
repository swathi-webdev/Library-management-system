"""Direct parameterized SQL queries for Dashboard analytics and Library Reports."""

from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from app.core.database import get_db_connection


def _shift_month(year: int, month: int, delta: int) -> tuple[int, int]:
    """Shift (year, month) by a signed number of months."""
    total_months = year * 12 + (month - 1) + delta
    new_year = total_months // 12
    new_month = (total_months % 12) + 1
    return new_year, new_month


def get_dashboard_metrics() -> dict:
    """Query top-level library KPIs directly from MySQL tables."""
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(
                """
                SELECT
                    COALESCE(SUM(total_quantity), 0) AS total_books,
                    COUNT(*) AS distinct_titles,
                    COALESCE(SUM(available_quantity), 0) AS available_books
                FROM books
                """
            )
            book_stats = cursor.fetchone()

            cursor.execute(
                """
                SELECT
                    COUNT(*) AS total_members,
                    COALESCE(SUM(CASE WHEN membership_status = 'active' THEN 1 ELSE 0 END), 0) AS active_members
                FROM members
                """
            )
            member_stats = cursor.fetchone()

            cursor.execute(
                """
                SELECT
                    COALESCE(SUM(CASE WHEN status = 'issued' THEN 1 ELSE 0 END), 0) AS issued_books,
                    COALESCE(
                        SUM(CASE WHEN status = 'issued' AND CURDATE() > return_due_date THEN 1 ELSE 0 END),
                        0
                    ) AS overdue_books
                FROM book_issues
                """
            )
            issue_stats = cursor.fetchone()

            cursor.execute(
                """
                SELECT COALESCE(SUM(amount_paid), 0.00) AS total_fines_collected
                FROM fine_payments
                """
            )
            fine_stats = cursor.fetchone()

            return {
                "total_books": int(book_stats["total_books"]),
                "distinct_titles": int(book_stats["distinct_titles"]),
                "available_books": int(book_stats["available_books"]),
                "issued_books": int(issue_stats["issued_books"]),
                "total_members": int(member_stats["total_members"]),
                "active_members": int(member_stats["active_members"]),
                "overdue_books": int(issue_stats["overdue_books"]),
                "total_fines_collected": Decimal(fine_stats["total_fines_collected"]),
            }
        finally:
            cursor.close()


def get_monthly_circulation(months_back: int = 6) -> list[dict]:
    """Return monthly issued and returned counts for the last N months (including zeros)."""
    today = date.today()
    month_buckets: list[tuple[str, str]] = []
    for offset in range(-(months_back - 1), 1):
        y, m = _shift_month(today.year, today.month, offset)
        month_key = f"{y:04d}-{m:02d}"
        month_label = datetime(y, m, 1).strftime("%b %Y")
        month_buckets.append((month_key, month_label))

    start_year, start_month = _shift_month(today.year, today.month, -(months_back - 1))
    window_start = date(start_year, start_month, 1)

    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(
                """
                SELECT
                    DATE_FORMAT(issue_date, '%Y-%m') AS month_key,
                    COUNT(*) AS issued_count
                FROM book_issues
                WHERE issue_date >= %s
                GROUP BY DATE_FORMAT(issue_date, '%Y-%m')
                """,
                (window_start,),
            )
            issued_map = {row["month_key"]: int(row["issued_count"]) for row in cursor.fetchall()}

            cursor.execute(
                """
                SELECT
                    DATE_FORMAT(actual_return_date, '%Y-%m') AS month_key,
                    COUNT(*) AS returned_count
                FROM book_issues
                WHERE status = 'returned' AND actual_return_date >= %s
                GROUP BY DATE_FORMAT(actual_return_date, '%Y-%m')
                """,
                (window_start,),
            )
            returned_map = {
                row["month_key"]: int(row["returned_count"]) for row in cursor.fetchall()
            }

            return [
                {
                    "month_key": key,
                    "month_label": label,
                    "issued_count": issued_map.get(key, 0),
                    "returned_count": returned_map.get(key, 0),
                }
                for key, label in month_buckets
            ]
        finally:
            cursor.close()


def get_most_borrowed_books(limit: int = 5) -> list[dict]:
    """Return top borrowed books ranked by number of issue records."""
    query = """
        SELECT
            b.book_id,
            b.title,
            b.author,
            b.isbn,
            b.category,
            b.available_quantity,
            b.total_quantity,
            COUNT(bi.issue_id) AS borrow_count
        FROM books b
        INNER JOIN book_issues bi ON bi.book_id = b.book_id
        GROUP BY
            b.book_id,
            b.title,
            b.author,
            b.isbn,
            b.category,
            b.available_quantity,
            b.total_quantity
        ORDER BY borrow_count DESC, b.book_id ASC
        LIMIT %s
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (limit,))
            return cursor.fetchall()
        finally:
            cursor.close()


def get_recent_issues(limit: int = 5) -> list[dict]:
    """Return most recent book issue transactions."""
    query = """
        SELECT
            bi.issue_id,
            bi.book_id,
            b.title AS book_title,
            bi.member_id,
            m.full_name AS member_name,
            bi.issue_date,
            bi.return_due_date,
            bi.actual_return_date,
            bi.status,
            bi.fine_amount
        FROM book_issues bi
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = bi.member_id
        ORDER BY bi.issue_date DESC, bi.issue_id DESC
        LIMIT %s
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (limit,))
            return cursor.fetchall()
        finally:
            cursor.close()


def get_recent_returns(limit: int = 5) -> list[dict]:
    """Return most recent book return transactions."""
    query = """
        SELECT
            bi.issue_id,
            bi.book_id,
            b.title AS book_title,
            bi.member_id,
            m.full_name AS member_name,
            bi.issue_date,
            bi.return_due_date,
            bi.actual_return_date,
            bi.status,
            bi.fine_amount
        FROM book_issues bi
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = bi.member_id
        WHERE bi.status = 'returned'
        ORDER BY bi.actual_return_date DESC, bi.issue_id DESC
        LIMIT %s
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (limit,))
            return cursor.fetchall()
        finally:
            cursor.close()


def get_books_report(
    search: Optional[str] = None,
    availability: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> list[dict]:
    """Query All Books or Available Books report with optional search and added-date range."""
    where_clauses: list[str] = []
    params: list[object] = []

    if search:
        like_pattern = f"%{search.strip()}%"
        where_clauses.append(
            "(title LIKE %s OR author LIKE %s OR isbn LIKE %s OR category LIKE %s)"
        )
        params.extend([like_pattern, like_pattern, like_pattern, like_pattern])

    if availability == "available":
        where_clauses.append("available_quantity > 0")

    if start_date:
        where_clauses.append("DATE(created_at) >= %s")
        params.append(start_date)

    if end_date:
        where_clauses.append("DATE(created_at) <= %s")
        params.append(end_date)

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    query = f"""
        SELECT
            book_id,
            isbn,
            title,
            author,
            category,
            publisher,
            published_year,
            total_quantity,
            available_quantity,
            shelf_location,
            created_at
        FROM books
        {where_sql}
        ORDER BY title ASC, book_id ASC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, tuple(params))
            return cursor.fetchall()
        finally:
            cursor.close()


def get_issue_based_report(
    mode: str,
    search: Optional[str] = None,
    member_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> list[dict]:
    """
    Query Issued Books ('issued'), Overdue Books ('overdue'), or Member Borrowing
    History ('history') reports with date-range filtering and search.
    """
    where_clauses: list[str] = []
    params: list[object] = []

    if mode == "issued":
        where_clauses.append("bi.status = 'issued'")
    elif mode == "overdue":
        where_clauses.append("bi.status = 'issued' AND CURDATE() > bi.return_due_date")

    if member_id is not None:
        where_clauses.append("bi.member_id = %s")
        params.append(member_id)

    if search:
        like_pattern = f"%{search.strip()}%"
        where_clauses.append(
            "(m.full_name LIKE %s OR m.email LIKE %s OR b.title LIKE %s OR b.isbn LIKE %s OR CAST(bi.issue_id AS CHAR) LIKE %s)"
        )
        params.extend([like_pattern, like_pattern, like_pattern, like_pattern, like_pattern])

    # Overdue reports filter by return_due_date; issued/history reports filter by issue_date
    date_column = "bi.return_due_date" if mode == "overdue" else "bi.issue_date"
    if start_date:
        where_clauses.append(f"{date_column} >= %s")
        params.append(start_date)
    if end_date:
        where_clauses.append(f"{date_column} <= %s")
        params.append(end_date)

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    # Compute overdue_days and ₹5/day fine dynamically for unreturned loans while preserving
    # the stored fine_amount for returned loans.
    query = f"""
        SELECT
            bi.issue_id,
            bi.book_id,
            b.title AS book_title,
            b.isbn AS book_isbn,
            bi.member_id,
            m.full_name AS member_name,
            m.email AS member_email,
            bi.issue_date,
            bi.return_due_date,
            bi.actual_return_date,
            bi.status,
            CASE
                WHEN bi.status = 'issued' THEN GREATEST(DATEDIFF(CURDATE(), bi.return_due_date), 0)
                ELSE GREATEST(DATEDIFF(COALESCE(bi.actual_return_date, bi.return_due_date), bi.return_due_date), 0)
            END AS overdue_days,
            CASE
                WHEN bi.status = 'returned' THEN bi.fine_amount
                WHEN bi.status = 'issued' AND CURDATE() > bi.return_due_date
                    THEN DATEDIFF(CURDATE(), bi.return_due_date) * 5.00
                ELSE 0.00
            END AS fine_amount
        FROM book_issues bi
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = bi.member_id
        {where_sql}
        ORDER BY bi.issue_id DESC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, tuple(params))
            rows = cursor.fetchall()
            for row in rows:
                row["overdue_days"] = int(row["overdue_days"])
                row["fine_amount"] = Decimal(row["fine_amount"])
            return rows
        finally:
            cursor.close()


def get_fine_collections_report(
    search: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> list[dict]:
    """Query Fine Collection report from fine_payments with date range and search."""
    where_clauses: list[str] = []
    params: list[object] = []

    if search:
        like_pattern = f"%{search.strip()}%"
        where_clauses.append(
            "(m.full_name LIKE %s OR m.email LIKE %s OR b.title LIKE %s OR CAST(fp.issue_id AS CHAR) LIKE %s)"
        )
        params.extend([like_pattern, like_pattern, like_pattern, like_pattern])

    if start_date:
        where_clauses.append("DATE(fp.payment_date) >= %s")
        params.append(start_date)

    if end_date:
        where_clauses.append("DATE(fp.payment_date) <= %s")
        params.append(end_date)

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    query = f"""
        SELECT
            fp.payment_id,
            fp.issue_id,
            fp.member_id,
            m.full_name AS member_name,
            m.email AS member_email,
            b.title AS book_title,
            fp.fine_amount,
            fp.amount_paid,
            fp.payment_date,
            fp.payment_method,
            fp.payment_status,
            fp.remarks
        FROM fine_payments fp
        INNER JOIN book_issues bi ON bi.issue_id = fp.issue_id
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = fp.member_id
        {where_sql}
        ORDER BY fp.payment_date DESC, fp.payment_id DESC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, tuple(params))
            return cursor.fetchall()
        finally:
            cursor.close()
