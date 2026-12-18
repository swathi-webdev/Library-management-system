"""Pydantic schemas for Member Management requests and responses."""

from datetime import date, datetime
from decimal import Decimal
from typing import List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

# Allowed enum values matching the MySQL members table definition
MembershipStatus = Literal["active", "inactive", "suspended"]
ProgramLevel = Literal["UG", "PG", "PhD", "Diploma", "Faculty", "Other"]


class MemberBase(BaseModel):
    """Shared member fields and validation rules."""

    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone_number: str = Field(..., min_length=7, max_length=20)
    # Academic grouping used for department-wise browsing and cascading book issues
    program_level: ProgramLevel = "UG"
    department: str = Field(..., min_length=1, max_length=100)
    designation: Optional[str] = Field(default=None, max_length=100)
    address: Optional[str] = Field(default=None, max_length=1000)
    registration_date: date = Field(default_factory=date.today)
    membership_status: MembershipStatus = "active"

    @field_validator("full_name", "phone_number", "department", mode="before")
    @classmethod
    def strip_required_strings(cls, value: object) -> object:
        """Trim surrounding whitespace from required strings."""
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        """Trim and lowercase email addresses for consistent uniqueness checks."""
        # Lowercasing prevents duplicate accounts differing only by letter case
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("address", "designation", mode="before")
    @classmethod
    def normalize_address(cls, value: object) -> object:
        """Convert blank address strings to None."""
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed if trimmed else None
        return value

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        """Ensure phone number contains valid phone characters and enough digits."""
        # Count numeric digits while permitting formatting symbols such as +, -, and spaces
        digits = [ch for ch in value if ch.isdigit()]
        if len(digits) < 7:
            raise ValueError("Phone number must contain at least 7 digits.")
        return value


class MemberCreate(MemberBase):
    """Payload for registering a new library member."""


class MemberUpdate(MemberBase):
    """Payload for updating an existing library member."""


class MemberBorrowingRecord(BaseModel):
    """Single borrowing history entry shown on a member profile."""

    issue_id: int
    book_id: int
    book_title: str
    book_isbn: str
    issue_date: date
    return_due_date: date
    actual_return_date: Optional[date] = None
    status: str
    fine_amount: Decimal
    amount_paid: Decimal
    balance_due: Decimal


class MemberResponse(BaseModel):
    """Member summary record returned in list and mutation responses."""

    member_id: int
    full_name: str
    email: str
    phone_number: str
    program_level: ProgramLevel
    department: str
    designation: Optional[str] = None
    address: Optional[str] = None
    registration_date: date
    membership_status: MembershipStatus
    active_issues_count: int = 0
    outstanding_fine: Decimal = Decimal("0.00")
    created_at: datetime
    updated_at: datetime


class MemberDetailResponse(MemberResponse):
    """Full member profile including borrowing history and fine totals."""

    total_fines_assessed: Decimal = Decimal("0.00")
    total_fines_paid: Decimal = Decimal("0.00")
    borrowing_history: List[MemberBorrowingRecord] = []


class MemberListResponse(BaseModel):
    """Paginated list of members matching search and status filters."""

    items: List[MemberResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
