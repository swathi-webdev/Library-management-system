"""Pydantic schemas for Dashboard analytics and Library Reports."""

from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel


class DashboardMetrics(BaseModel):
    """Top-level KPI figures queried from MySQL."""

    total_books: int
    distinct_titles: int
    available_books: int
    issued_books: int
    total_members: int
    active_members: int
    overdue_books: int
    total_fines_collected: Decimal


class MonthlyCirculationPoint(BaseModel):
    """Monthly issue and return counts for Recharts visualization."""

    month_key: str
    month_label: str
    issued_count: int
    returned_count: int


class MostBorrowedBookItem(BaseModel):
    """Book ranked by total borrow count."""

    book_id: int
    title: str
    author: str
    isbn: str
    category: str
    borrow_count: int
    available_quantity: int
    total_quantity: int


class RecentIssueActivity(BaseModel):
    """Recent issue or return activity row shown on the dashboard."""

    issue_id: int
    book_id: int
    book_title: str
    member_id: int
    member_name: str
    issue_date: date
    return_due_date: date
    actual_return_date: Optional[date] = None
    status: str
    fine_amount: Decimal


class DashboardResponse(BaseModel):
    """Complete payload for the main library dashboard."""

    metrics: DashboardMetrics
    monthly_circulation: List[MonthlyCirculationPoint]
    most_borrowed_books: List[MostBorrowedBookItem]
    recent_issues: List[RecentIssueActivity]
    recent_returns: List[RecentIssueActivity]


class BookReportRow(BaseModel):
    """Row in All Books / Available Books reports."""

    book_id: int
    isbn: str
    title: str
    author: str
    category: str
    publisher: Optional[str] = None
    published_year: Optional[int] = None
    total_quantity: int
    available_quantity: int
    shelf_location: Optional[str] = None
    created_at: datetime


class BookReportResponse(BaseModel):
    """Response for All Books and Available Books reports."""

    items: List[BookReportRow]
    total: int
    total_copies: int
    available_copies: int


class IssuedBookReportRow(BaseModel):
    """Row in Issued Books / Overdue Books / Member Borrowing History reports."""

    issue_id: int
    book_id: int
    book_title: str
    book_isbn: str
    member_id: int
    member_name: str
    member_email: str
    issue_date: date
    return_due_date: date
    actual_return_date: Optional[date] = None
    status: str
    overdue_days: int
    fine_amount: Decimal


class IssueReportResponse(BaseModel):
    """Response for Issued, Overdue, and Member Borrowing History reports."""

    items: List[IssuedBookReportRow]
    total: int
    total_fine_amount: Decimal


class FineCollectionReportRow(BaseModel):
    """Row in the Fine Collection report."""

    payment_id: int
    issue_id: int
    member_id: int
    member_name: str
    member_email: str
    book_title: str
    fine_amount: Decimal
    amount_paid: Decimal
    payment_date: datetime
    payment_method: str
    payment_status: str
    remarks: Optional[str] = None


class FineCollectionReportResponse(BaseModel):
    """Response for the Fine Collection report with aggregate collected sum."""

    items: List[FineCollectionReportRow]
    total: int
    total_collected: Decimal
