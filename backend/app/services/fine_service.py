"""Business logic for Fine Management and payment tracking."""

import math
from typing import Optional

from fastapi import HTTPException, status

from app.repositories import fine_repository, member_repository
from app.schemas.fine import FinePaymentCreate


def list_fines(
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> dict:
    """Return paginated fine records along with aggregate fine summary totals."""
    items, total = fine_repository.list_fine_issues(
        search=search,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    summary = fine_repository.get_fine_summary_totals()
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    return {
        "items": items,
        "summary": summary,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def list_payment_history(
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> dict:
    """Return paginated append-only fine payment history."""
    items, total = fine_repository.list_fine_payments(
        search=search,
        page=page,
        page_size=page_size,
    )
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def record_payment(payload: FinePaymentCreate, admin_user_id: int) -> dict:
    """Record a new full or partial fine payment and return the created payment row."""
    # Inserts a new append-only fine_payments record without modifying earlier payments
    payment_id = fine_repository.record_fine_payment_transaction(
        issue_id=payload.issue_id,
        amount_paid=payload.amount_paid,
        payment_method=payload.payment_method,
        recorded_by=admin_user_id,
        payment_date=payload.payment_date,
        remarks=payload.remarks,
    )
    payment = fine_repository.get_payment_by_id(payment_id)
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Payment was recorded but could not be loaded.",
        )
    return payment


def get_member_fines(member_id: int) -> dict:
    """Return fine summary, fine issues, and payment history for a specific member."""
    # Confirm member exists before aggregating their fine ledger
    member = member_repository.get_member_by_id(member_id)
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Member with ID {member_id} was not found.",
        )

    summary = fine_repository.get_fine_summary_totals(member_id=member_id)
    fine_issues, _ = fine_repository.list_fine_issues(
        member_id=member_id,
        page=1,
        page_size=100,
    )
    payment_history, _ = fine_repository.list_fine_payments(
        member_id=member_id,
        page=1,
        page_size=100,
    )
    return {
        "member_id": member["member_id"],
        "member_name": member["full_name"],
        "summary": summary,
        "fine_issues": fine_issues,
        "payment_history": payment_history,
    }
