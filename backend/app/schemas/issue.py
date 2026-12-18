"""Pydantic schemas for Book Issue and Return Management."""

from datetime import date, datetime
from decimal import Decimal
from typing import List, Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

# Circulation states matching book_issues.status ENUM
IssueStatus = Literal["issued", "returned"]


class IssueCreate(BaseModel):
    """Payload for issuing an available book copy to an active member."""

    # Positive foreign keys pointing to books.book_id and members.member_id
    book_id: int = Field(..., ge=1)
    member_id: int = Field(..., ge=1)
    issue_date: date = Field(default_factory=date.today)
    return_due_date: date
    notes: Optional[str] = Field(default=None, max_length=255)

    @field_validator("notes", mode="before")
    @classmethod
    def normalize_notes(cls, value: object) -> object:
        """Convert blank notes strings to None."""
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed if trimmed else None
        return value

    @model_validator(mode="after")
    def validate_due_date(self) -> "IssueCreate":
        """Ensure return_due_date is on or after issue_date."""
        # Mirrors the MySQL chk_issues_due_date constraint for friendly 422 feedback
        if self.return_due_date < self.issue_date:
            raise ValueError("Return due date cannot be earlier than the issue date.")
        return self


class ReturnBookRequest(BaseModel):
    """Payload for processing a book return and calculating overdue fines."""

    actual_return_date: date = Field(default_factory=date.today)
    notes: Optional[str] = Field(default=None, max_length=255)

    @field_validator("notes", mode="before")
    @classmethod
    def normalize_notes(cls, value: object) -> object:
        """Convert blank notes strings to None."""
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed if trimmed else None
        return value


class IssueResponse(BaseModel):
    """Detailed book issue/return record returned to the frontend."""

    issue_id: int
    book_id: int
    book_title: str
    book_isbn: str
    book_barcode: Optional[str] = None
    book_author: str
    member_id: int
    member_name: str
    member_email: str
    member_program_level: str
    member_department: str
    membership_status: str
    issued_by: Optional[int] = None
    issued_by_username: Optional[str] = None
    issue_date: date
    return_due_date: date
    actual_return_date: Optional[date] = None
    status: IssueStatus
    fine_amount: Decimal
    amount_paid: Decimal = Decimal("0.00")
    overdue_days: int = 0
    is_overdue: bool = False
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class IssueListResponse(BaseModel):
    """Paginated list of book issue records."""

    items: List[IssueResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
