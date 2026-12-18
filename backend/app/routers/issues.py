"""Book Issue and Return API endpoints protected by admin JWT authentication."""

from typing import Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_admin
from app.schemas.issue import IssueCreate, IssueListResponse, IssueResponse, IssueStatus, ReturnBookRequest
from app.services import issue_service

# All circulation endpoints require an authenticated admin session
router = APIRouter(
    prefix="/api/issues",
    tags=["Issues"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=IssueListResponse)
def get_issues(
    search: Optional[str] = Query(default=None, max_length=120),
    status_filter: Optional[IssueStatus] = Query(default=None, alias="status"),
    overdue_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
) -> dict:
    """List issue/return transactions with search, status, overdue filter, and pagination."""
    return issue_service.list_issues(
        search=search,
        issue_status=status_filter,
        overdue_only=overdue_only,
        page=page,
        page_size=page_size,
    )


# Registered before /{issue_id} so '/overdue' is matched as a literal route
@router.get("/overdue", response_model=IssueListResponse)
def get_overdue_issues(
    search: Optional[str] = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
) -> dict:
    """List currently issued books that are past their return due date."""
    return issue_service.list_issues(
        search=search,
        issue_status="issued",
        overdue_only=True,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=IssueResponse, status_code=status.HTTP_201_CREATED)
def issue_book(
    payload: IssueCreate,
    current_admin: dict = Depends(get_current_admin),
) -> dict:
    """Issue an available book to an active library member."""
    return issue_service.create_book_issue(
        payload=payload,
        admin_user_id=current_admin["user_id"],
    )


@router.get("/{issue_id}", response_model=IssueResponse)
def get_issue(issue_id: int) -> dict:
    """Retrieve a single book issue record by ID."""
    return issue_service.get_issue_details(issue_id)


@router.post("/{issue_id}/return", response_model=IssueResponse)
def return_book(issue_id: int, payload: ReturnBookRequest) -> dict:
    """Process a book return, restore inventory, and record any overdue fine."""
    return issue_service.process_book_return(issue_id=issue_id, payload=payload)
