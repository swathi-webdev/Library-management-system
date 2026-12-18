"""Dashboard and Reports API endpoints protected by admin JWT authentication."""

from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query

from app.core.security import get_current_admin
from app.schemas.report import (
    BookReportResponse,
    DashboardResponse,
    FineCollectionReportResponse,
    IssueReportResponse,
)
from app.services import report_service

# All dashboard and report endpoints require an authenticated admin session
router = APIRouter(
    prefix="/api/reports",
    tags=["Reports"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("/dashboard", response_model=DashboardResponse)
def get_dashboard() -> dict:
    """Return live dashboard KPIs, charts data, top books, and recent activity."""
    return report_service.get_dashboard_data()


@router.get("/books", response_model=BookReportResponse)
def get_books_report(
    search: Optional[str] = Query(default=None, max_length=120),
    availability: Optional[Literal["available"]] = Query(default=None),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
) -> dict:
    """Generate All Books or Available Books report with search and date filtering."""
    return report_service.get_books_report(
        search=search,
        availability=availability,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/issued-books", response_model=IssueReportResponse)
def get_issued_books_report(
    search: Optional[str] = Query(default=None, max_length=120),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
) -> dict:
    """Generate Issued Books report filtered by issue date range and search."""
    return report_service.get_issued_books_report(
        search=search,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/overdue-books", response_model=IssueReportResponse)
def get_overdue_books_report(
    search: Optional[str] = Query(default=None, max_length=120),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
) -> dict:
    """Generate Overdue Books report filtered by due date range and search."""
    return report_service.get_overdue_books_report(
        search=search,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/member-history", response_model=IssueReportResponse)
def get_member_history_report(
    search: Optional[str] = Query(default=None, max_length=120),
    member_id: Optional[int] = Query(default=None, ge=1),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
) -> dict:
    """Generate Member Borrowing History report across all loans and returns."""
    return report_service.get_member_borrowing_history_report(
        search=search,
        member_id=member_id,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/fine-collections", response_model=FineCollectionReportResponse)
def get_fine_collections_report(
    search: Optional[str] = Query(default=None, max_length=120),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
) -> dict:
    """Generate Fine Collection report filtered by payment date range and search."""
    return report_service.get_fine_collections_report(
        search=search,
        start_date=start_date,
        end_date=end_date,
    )
