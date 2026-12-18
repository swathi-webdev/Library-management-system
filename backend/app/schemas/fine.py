"""Pydantic schemas for Fine Management and append-only payment records."""

from datetime import date, datetime
from decimal import Decimal
from typing import List, Literal, Optional

from pydantic import BaseModel, Field, field_validator

# Supported payment channels and fine settlement states
PaymentMethod = Literal["cash", "upi", "card", "bank_transfer", "other"]
FineRecordStatus = Literal["unpaid", "partial", "paid"]
PaymentStatus = Literal["partial", "paid"]


class FinePaymentCreate(BaseModel):
    """Payload for recording a full or partial fine payment against an issue."""

    issue_id: int = Field(..., ge=1)
    # Require strictly positive payment amounts rounded to 2 decimal places (₹)
    amount_paid: Decimal = Field(..., gt=Decimal("0.00"), max_digits=10, decimal_places=2)
    payment_method: PaymentMethod = "cash"
    # Optional custom timestamp; defaults to server datetime inside repository
    payment_date: Optional[datetime] = None
    remarks: Optional[str] = Field(default=None, max_length=255)

    @field_validator("remarks", mode="before")
    @classmethod
    def normalize_remarks(cls, value: object) -> object:
        """Convert blank remarks strings to None."""
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed if trimmed else None
        return value


class FineIssueItem(BaseModel):
    """Summary of an assessed fine on a book issue and its payment progress."""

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
    status: str = "returned"
    overdue_days: int = 0
    fine_amount: Decimal
    amount_paid: Decimal
    balance_due: Decimal
    payment_status: FineRecordStatus


class FineSummaryTotals(BaseModel):
    """Aggregate fine statistics computed directly from MySQL."""

    total_fines_assessed: Decimal
    total_collected: Decimal
    total_outstanding: Decimal


class FineListResponse(BaseModel):
    """Paginated list of fine records with summary totals."""

    items: List[FineIssueItem]
    summary: FineSummaryTotals
    total: int
    page: int
    page_size: int
    total_pages: int


class FinePaymentResponse(BaseModel):
    """Single immutable fine payment transaction record."""

    payment_id: int
    issue_id: int
    member_id: int
    member_name: str
    member_email: str
    book_id: int
    book_title: str
    recorded_by: Optional[int] = None
    recorded_by_username: Optional[str] = None
    fine_amount: Decimal
    amount_paid: Decimal
    payment_date: datetime
    payment_method: PaymentMethod
    payment_status: PaymentStatus
    remarks: Optional[str] = None
    created_at: datetime


class FinePaymentListResponse(BaseModel):
    """Paginated append-only fine payment history."""

    items: List[FinePaymentResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class MemberFinesResponse(BaseModel):
    """Fine issues and payment history scoped to a single member."""

    member_id: int
    member_name: str
    summary: FineSummaryTotals
    fine_issues: List[FineIssueItem]
    payment_history: List[FinePaymentResponse]
