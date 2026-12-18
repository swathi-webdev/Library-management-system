"""Direct parameterized SQL queries and transactions for book_issues."""

from datetime import date
from decimal import Decimal
from typing import Optional

from fastapi import HTTPException, status

from app.core.database import get_db_connection

DAILY_OVERDUE_FINE_RATE = Decimal("5.00")


def _enrich_issue_row(row: dict) -> dict:
    """Compute overdue days and boolean overdue status for an issue row."""
    today = date.today()
    due_date = row["return_due_date"]
    if row["status"] == "issued":
        overdue_days = max((today - due_date).days, 0)
        row["overdue_days"] = overdue_days
        row["is_overdue"] = overdue_days > 0
        # Preview accrued fine for unreturned overdue books without mutating stored fine_amount
        if overdue_days > 0 and Decimal(row["fine_amount"]) == Decimal("0.00"):
            row["fine_amount"] = Decimal(overdue_days) * DAILY_OVERDUE_FINE_RATE
    else:
        return_date = row["actual_return_date"] or due_date
        row["overdue_days"] = max((return_date - due_date).days, 0)
        row["is_overdue"] = row["overdue_days"] > 0
    return row


def list_issues(
    search: Optional[str] = None,
    issue_status: Optional[str] = None,
    overdue_only: bool = False,
    page: int = 1,
    page_size: int = 10,
) -> tuple[list[dict], int]:
    """List book issues with member/book info, search, status/overdue filter, and pagination."""
    where_clauses: list[str] = []
    params: list[object] = []

    if search:
        like_pattern = f"%{search.strip()}%"
        where_clauses.append(
            "(m.full_name LIKE %s OR b.title LIKE %s OR b.isbn LIKE %s "
            "OR b.barcode LIKE %s OR CAST(bi.issue_id AS CHAR) LIKE %s)"
        )
        params.extend([like_pattern, like_pattern, like_pattern, like_pattern, like_pattern])

    if issue_status:
        where_clauses.append("bi.status = %s")
        params.append(issue_status)

    if overdue_only:
        where_clauses.append("bi.status = 'issued' AND CURDATE() > bi.return_due_date")

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    count_query = f"""
        SELECT COUNT(*) AS total_count
        FROM book_issues bi
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = bi.member_id
        {where_sql}
    """

    offset = (page - 1) * page_size
    data_query = f"""
        SELECT
            bi.issue_id,
            bi.book_id,
            b.title AS book_title,
            b.isbn AS book_isbn,
            b.barcode AS book_barcode,
            b.author AS book_author,
            bi.member_id,
            m.full_name AS member_name,
            m.email AS member_email,
            m.program_level AS member_program_level,
            m.department AS member_department,
            m.membership_status,
            bi.issued_by,
            u.username AS issued_by_username,
            bi.issue_date,
            bi.return_due_date,
            bi.actual_return_date,
            bi.status,
            bi.fine_amount,
            COALESCE(fp_sum.total_paid, 0.00) AS amount_paid,
            bi.notes,
            bi.created_at,
            bi.updated_at
        FROM book_issues bi
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = bi.member_id
        LEFT JOIN users u ON u.user_id = bi.issued_by
        LEFT JOIN (
            SELECT issue_id, SUM(amount_paid) AS total_paid
            FROM fine_payments
            GROUP BY issue_id
        ) fp_sum ON fp_sum.issue_id = bi.issue_id
        {where_sql}
        ORDER BY bi.issue_id DESC
        LIMIT %s OFFSET %s
    """

    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(count_query, tuple(params))
            total_count = int(cursor.fetchone()["total_count"])

            cursor.execute(data_query, tuple(params) + (page_size, offset))
            rows = [_enrich_issue_row(row) for row in cursor.fetchall()]
            return rows, total_count
        finally:
            cursor.close()


def get_issue_by_id(issue_id: int) -> Optional[dict]:
    """Fetch a single issue record with joined book, member, and payment info."""
    query = """
        SELECT
            bi.issue_id,
            bi.book_id,
            b.title AS book_title,
            b.isbn AS book_isbn,
            b.barcode AS book_barcode,
            b.author AS book_author,
            bi.member_id,
            m.full_name AS member_name,
            m.email AS member_email,
            m.program_level AS member_program_level,
            m.department AS member_department,
            m.membership_status,
            bi.issued_by,
            u.username AS issued_by_username,
            bi.issue_date,
            bi.return_due_date,
            bi.actual_return_date,
            bi.status,
            bi.fine_amount,
            COALESCE(fp_sum.total_paid, 0.00) AS amount_paid,
            bi.notes,
            bi.created_at,
            bi.updated_at
        FROM book_issues bi
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = bi.member_id
        LEFT JOIN users u ON u.user_id = bi.issued_by
        LEFT JOIN (
            SELECT issue_id, SUM(amount_paid) AS total_paid
            FROM fine_payments
            GROUP BY issue_id
        ) fp_sum ON fp_sum.issue_id = bi.issue_id
        WHERE bi.issue_id = %s
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (issue_id,))
            row = cursor.fetchone()
            return _enrich_issue_row(row) if row is not None else None
        finally:
            cursor.close()


def issue_book_transaction(
    book_id: int,
    member_id: int,
    issued_by: int,
    issue_date: date,
    return_due_date: date,
    notes: Optional[str] = None,
) -> int:
    """
    Atomically verify member status, book availability, and duplicate active issue,
    then insert the book_issues record and decrement books.available_quantity.
    """
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            # Lock member row to verify active status consistently
            cursor.execute(
                """
                SELECT member_id, full_name, membership_status
                FROM members
                WHERE member_id = %s
                FOR UPDATE
                """,
                (member_id,),
            )
            member = cursor.fetchone()
            if not member:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Member with ID {member_id} was not found.",
                )
            if member["membership_status"] != "active":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Member '{member['full_name']}' cannot borrow books because their "
                        f"membership status is '{member['membership_status']}'."
                    ),
                )

            # Lock book row to avoid race conditions on available_quantity
            cursor.execute(
                """
                SELECT book_id, title, available_quantity
                FROM books
                WHERE book_id = %s
                FOR UPDATE
                """,
                (book_id,),
            )
            book = cursor.fetchone()
            if not book:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Book with ID {book_id} was not found.",
                )
            if int(book["available_quantity"]) <= 0:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"No copies of '{book['title']}' are currently available to issue.",
                )

            # Prevent duplicate active issue for the same member and book
            cursor.execute(
                """
                SELECT issue_id
                FROM book_issues
                WHERE book_id = %s AND member_id = %s AND status = 'issued'
                LIMIT 1
                FOR UPDATE
                """,
                (book_id, member_id),
            )
            existing_active = cursor.fetchone()
            if existing_active:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        f"Member '{member['full_name']}' already has an active issue "
                        f"(#{existing_active['issue_id']}) for '{book['title']}'."
                    ),
                )

            # Insert issue record
            cursor.execute(
                """
                INSERT INTO book_issues (
                    book_id,
                    member_id,
                    issued_by,
                    issue_date,
                    return_due_date,
                    status,
                    fine_amount,
                    notes
                ) VALUES (%s, %s, %s, %s, %s, 'issued', 0.00, %s)
                """,
                (book_id, member_id, issued_by, issue_date, return_due_date, notes),
            )
            new_issue_id = cursor.lastrowid

            # Decrement available copies
            cursor.execute(
                """
                UPDATE books
                SET available_quantity = available_quantity - 1
                WHERE book_id = %s AND available_quantity > 0
                """,
                (book_id,),
            )
            if cursor.rowcount == 0:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Book inventory changed concurrently. Please try again.",
                )

            return new_issue_id
        finally:
            cursor.close()


def return_book_transaction(
    issue_id: int,
    actual_return_date: date,
    notes: Optional[str] = None,
) -> int:
    """
    Atomically process a book return: validate status and date, calculate ₹5/day
    overdue fine, update book_issues, and increment books.available_quantity.
    """
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            # Lock the issue record for update
            cursor.execute(
                """
                SELECT
                    issue_id,
                    book_id,
                    issue_date,
                    return_due_date,
                    status,
                    notes
                FROM book_issues
                WHERE issue_id = %s
                FOR UPDATE
                """,
                (issue_id,),
            )
            issue = cursor.fetchone()
            if not issue:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Issue record #{issue_id} was not found.",
                )

            if issue["status"] == "returned":
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Issue record #{issue_id} has already been returned.",
                )

            if actual_return_date < issue["issue_date"]:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Actual return date ({actual_return_date}) cannot be earlier "
                        f"than issue date ({issue['issue_date']})."
                    ),
                )

            # Calculate overdue days and ₹5/day fine
            overdue_days = max((actual_return_date - issue["return_due_date"]).days, 0)
            fine_amount = Decimal(overdue_days) * DAILY_OVERDUE_FINE_RATE
            updated_notes = notes if notes is not None else issue["notes"]

            cursor.execute(
                """
                UPDATE book_issues
                SET
                    actual_return_date = %s,
                    status = 'returned',
                    fine_amount = %s,
                    notes = %s
                WHERE issue_id = %s
                """,
                (actual_return_date, fine_amount, updated_notes, issue_id),
            )

            # Lock book row and restore available_quantity without exceeding total_quantity
            cursor.execute(
                """
                SELECT book_id, available_quantity, total_quantity
                FROM books
                WHERE book_id = %s
                FOR UPDATE
                """,
                (issue["book_id"],),
            )
            book = cursor.fetchone()
            if book and int(book["available_quantity"]) < int(book["total_quantity"]):
                cursor.execute(
                    """
                    UPDATE books
                    SET available_quantity = available_quantity + 1
                    WHERE book_id = %s
                    """,
                    (issue["book_id"],),
                )

            return issue_id
        finally:
            cursor.close()
