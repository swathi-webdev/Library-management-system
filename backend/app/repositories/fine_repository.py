"""Direct parameterized SQL queries and transactions for fine_payments."""

from datetime import datetime
from decimal import Decimal
from typing import Optional

from fastapi import HTTPException, status

from app.core.database import get_db_connection

# Live fine calculation rule: ₹5.00 per overdue day even before the book is returned
_EFFECTIVE_FINE_SQL = """
    CASE
        WHEN bi.status = 'returned' THEN bi.fine_amount
        WHEN bi.status = 'issued' AND CURDATE() > bi.return_due_date
            THEN DATEDIFF(CURDATE(), bi.return_due_date) * 5.00
        ELSE 0.00
    END
"""


def _derive_fine_status(fine_amount: Decimal, amount_paid: Decimal) -> str:
    """Compute unpaid, partial, or paid status from fine and paid amounts."""
    if amount_paid <= Decimal("0.00"):
        return "unpaid"
    if amount_paid >= fine_amount:
        return "paid"
    return "partial"


def get_fine_summary_totals(member_id: Optional[int] = None) -> dict:
    """Calculate total fines assessed/accruing (₹5/day overdue), collected, and outstanding."""
    if member_id is not None:
        assessed_query = f"""
            SELECT COALESCE(SUM({_EFFECTIVE_FINE_SQL}), 0.00) AS total_assessed
            FROM book_issues bi
            WHERE bi.member_id = %s
        """
        paid_query = """
            SELECT COALESCE(SUM(amount_paid), 0.00) AS total_collected
            FROM fine_payments
            WHERE member_id = %s
        """
        params = (member_id,)
    else:
        assessed_query = f"""
            SELECT COALESCE(SUM({_EFFECTIVE_FINE_SQL}), 0.00) AS total_assessed
            FROM book_issues bi
        """
        paid_query = """
            SELECT COALESCE(SUM(amount_paid), 0.00) AS total_collected
            FROM fine_payments
        """
        params = ()

    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(assessed_query, params)
            total_assessed = Decimal(cursor.fetchone()["total_assessed"])

            cursor.execute(paid_query, params)
            total_collected = Decimal(cursor.fetchone()["total_collected"])

            total_outstanding = max(total_assessed - total_collected, Decimal("0.00"))
            return {
                "total_fines_assessed": total_assessed,
                "total_collected": total_collected,
                "total_outstanding": total_outstanding,
            }
        finally:
            cursor.close()


def list_fine_issues(
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    member_id: Optional[int] = None,
    page: int = 1,
    page_size: int = 10,
) -> tuple[list[dict], int]:
    """List finalized and live-accruing overdue fines (₹5/day) with payment balances."""
    # Include both returned issues with stored fines and unreturned overdue issues (₹5/day)
    where_clauses: list[str] = [f"({_EFFECTIVE_FINE_SQL}) > 0.00"]
    params: list[object] = []

    if member_id is not None:
        where_clauses.append("bi.member_id = %s")
        params.append(member_id)

    if search:
        like_pattern = f"%{search.strip()}%"
        where_clauses.append(
            "(m.full_name LIKE %s OR m.email LIKE %s OR b.title LIKE %s OR CAST(bi.issue_id AS CHAR) LIKE %s)"
        )
        params.extend([like_pattern, like_pattern, like_pattern, like_pattern])

    # Filter outstanding vs settled fines using effective fine (finalized or live accrued)
    if status_filter == "outstanding":
        where_clauses.append(f"(({_EFFECTIVE_FINE_SQL}) - COALESCE(fp_sum.total_paid, 0.00)) > 0.00")
    elif status_filter == "paid":
        where_clauses.append(f"(({_EFFECTIVE_FINE_SQL}) - COALESCE(fp_sum.total_paid, 0.00)) <= 0.00")

    where_sql = f"WHERE {' AND '.join(where_clauses)}"

    # Aggregate payments in a derived table so each book_issues row appears once with its balance_due
    base_subquery = f"""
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
                WHEN bi.status = 'returned' THEN GREATEST(DATEDIFF(COALESCE(bi.actual_return_date, bi.return_due_date), bi.return_due_date), 0)
                ELSE GREATEST(DATEDIFF(CURDATE(), bi.return_due_date), 0)
            END AS overdue_days,
            ({_EFFECTIVE_FINE_SQL}) AS fine_amount,
            COALESCE(fp_sum.total_paid, 0.00) AS amount_paid,
            GREATEST(({_EFFECTIVE_FINE_SQL}) - COALESCE(fp_sum.total_paid, 0.00), 0.00) AS balance_due
        FROM book_issues bi
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = bi.member_id
        LEFT JOIN (
            SELECT issue_id, SUM(amount_paid) AS total_paid
            FROM fine_payments
            GROUP BY issue_id
        ) fp_sum ON fp_sum.issue_id = bi.issue_id
        {where_sql}
    """

    count_query = f"SELECT COUNT(*) AS total_count FROM ({base_subquery}) AS fine_rows"
    offset = (page - 1) * page_size
    data_query = f"{base_subquery} ORDER BY issue_id DESC LIMIT %s OFFSET %s"

    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(count_query, tuple(params))
            total_count = int(cursor.fetchone()["total_count"])

            cursor.execute(data_query, tuple(params) + (page_size, offset))
            rows = cursor.fetchall()
            for row in rows:
                row["payment_status"] = _derive_fine_status(
                    Decimal(row["fine_amount"]),
                    Decimal(row["amount_paid"]),
                )
            return rows, total_count
        finally:
            cursor.close()


def list_fine_payments(
    search: Optional[str] = None,
    member_id: Optional[int] = None,
    page: int = 1,
    page_size: int = 10,
) -> tuple[list[dict], int]:
    """List append-only fine payment history records."""
    where_clauses: list[str] = []
    params: list[object] = []

    if member_id is not None:
        where_clauses.append("fp.member_id = %s")
        params.append(member_id)

    if search:
        like_pattern = f"%{search.strip()}%"
        where_clauses.append(
            "(m.full_name LIKE %s OR m.email LIKE %s OR b.title LIKE %s OR CAST(fp.issue_id AS CHAR) LIKE %s)"
        )
        params.extend([like_pattern, like_pattern, like_pattern, like_pattern])

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    count_query = f"""
        SELECT COUNT(*) AS total_count
        FROM fine_payments fp
        INNER JOIN book_issues bi ON bi.issue_id = fp.issue_id
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = fp.member_id
        {where_sql}
    """

    offset = (page - 1) * page_size
    data_query = f"""
        SELECT
            fp.payment_id,
            fp.issue_id,
            fp.member_id,
            m.full_name AS member_name,
            m.email AS member_email,
            bi.book_id,
            b.title AS book_title,
            fp.recorded_by,
            u.username AS recorded_by_username,
            fp.fine_amount,
            fp.amount_paid,
            fp.payment_date,
            fp.payment_method,
            fp.payment_status,
            fp.remarks,
            fp.created_at
        FROM fine_payments fp
        INNER JOIN book_issues bi ON bi.issue_id = fp.issue_id
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = fp.member_id
        LEFT JOIN users u ON u.user_id = fp.recorded_by
        {where_sql}
        ORDER BY fp.payment_id DESC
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


def get_payment_by_id(payment_id: int) -> Optional[dict]:
    """Fetch a single fine payment record with member, book, and recorder info."""
    query = """
        SELECT
            fp.payment_id,
            fp.issue_id,
            fp.member_id,
            m.full_name AS member_name,
            m.email AS member_email,
            bi.book_id,
            b.title AS book_title,
            fp.recorded_by,
            u.username AS recorded_by_username,
            fp.fine_amount,
            fp.amount_paid,
            fp.payment_date,
            fp.payment_method,
            fp.payment_status,
            fp.remarks,
            fp.created_at
        FROM fine_payments fp
        INNER JOIN book_issues bi ON bi.issue_id = fp.issue_id
        INNER JOIN books b ON b.book_id = bi.book_id
        INNER JOIN members m ON m.member_id = fp.member_id
        LEFT JOIN users u ON u.user_id = fp.recorded_by
        WHERE fp.payment_id = %s
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (payment_id,))
            return cursor.fetchone()
        finally:
            cursor.close()


def record_fine_payment_transaction(
    issue_id: int,
    amount_paid: Decimal,
    payment_method: str,
    recorded_by: int,
    payment_date: Optional[datetime] = None,
    remarks: Optional[str] = None,
) -> int:
    """
    Atomically verify the remaining fine balance for an issue and insert a new
    append-only fine_payments record without overwriting historical payments.
    """
    effective_payment_date = payment_date or datetime.now()

    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            # Lock the issue row so concurrent payments cannot overpay the balance
            cursor.execute(
                """
                SELECT issue_id, member_id, status, fine_amount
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

            if issue["status"] != "returned":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Please return the book first to finalize the overdue fine before recording payment.",
                )

            fine_amount = Decimal(issue["fine_amount"])
            if fine_amount <= Decimal("0.00"):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Issue record #{issue_id} does not have any fine assessed.",
                )

            cursor.execute(
                """
                SELECT COALESCE(SUM(amount_paid), 0.00) AS total_paid
                FROM fine_payments
                WHERE issue_id = %s
                """,
                (issue_id,),
            )
            already_paid = Decimal(cursor.fetchone()["total_paid"])
            remaining_balance = fine_amount - already_paid

            if remaining_balance <= Decimal("0.00"):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Fine for issue #{issue_id} has already been paid in full.",
                )

            if amount_paid > remaining_balance:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Payment amount (₹{amount_paid:.2f}) exceeds remaining fine "
                        f"balance (₹{remaining_balance:.2f})."
                    ),
                )

            new_total_paid = already_paid + amount_paid
            payment_status = "paid" if new_total_paid >= fine_amount else "partial"

            cursor.execute(
                """
                INSERT INTO fine_payments (
                    issue_id,
                    member_id,
                    recorded_by,
                    fine_amount,
                    amount_paid,
                    payment_date,
                    payment_method,
                    payment_status,
                    remarks
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    issue_id,
                    issue["member_id"],
                    recorded_by,
                    fine_amount,
                    amount_paid,
                    effective_payment_date,
                    payment_method,
                    payment_status,
                    remarks,
                ),
            )
            return cursor.lastrowid
        finally:
            cursor.close()
