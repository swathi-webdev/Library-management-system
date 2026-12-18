"""Business logic for Book Issue and Return Management."""

import math
from typing import Optional

from fastapi import HTTPException, status

from app.repositories import issue_repository
from app.schemas.issue import IssueCreate, ReturnBookRequest


def list_issues(
    search: Optional[str] = None,
    issue_status: Optional[str] = None,
    overdue_only: bool = False,
    page: int = 1,
    page_size: int = 10,
) -> dict:
    """Return paginated issue records matching optional search and status filters."""
    items, total = issue_repository.list_issues(
        search=search,
        issue_status=issue_status,
        overdue_only=overdue_only,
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


def get_issue_details(issue_id: int) -> dict:
    """Fetch a single issue record or raise 404."""
    issue = issue_repository.get_issue_by_id(issue_id)
    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Issue record #{issue_id} was not found.",
        )
    return issue


def create_book_issue(payload: IssueCreate, admin_user_id: int) -> dict:
    """Execute transactional book issue and return the created issue record."""
    # Delegate to repository transaction that locks member/book rows and updates stock atomically
    issue_id = issue_repository.issue_book_transaction(
        book_id=payload.book_id,
        member_id=payload.member_id,
        issued_by=admin_user_id,
        issue_date=payload.issue_date,
        return_due_date=payload.return_due_date,
        notes=payload.notes,
    )
    return get_issue_details(issue_id)


def process_book_return(issue_id: int, payload: ReturnBookRequest) -> dict:
    """Execute transactional book return, assess overdue fine, and return updated record."""
    # Atomically records return date, ₹5/day overdue fine, and increments available_quantity
    issue_repository.return_book_transaction(
        issue_id=issue_id,
        actual_return_date=payload.actual_return_date,
        notes=payload.notes,
    )
    return get_issue_details(issue_id)
