"""Pydantic schemas for Master Data setup (Departments, Designations, Book Categories)."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

from app.schemas.member import ProgramLevel


class MasterSetupOverview(BaseModel):
    """Live MySQL counts used to show setup readiness before daily library operations."""

    departments_count: int
    designations_count: int
    categories_count: int
    books_count: int
    active_members_count: int


class DepartmentCreate(BaseModel):
    """Payload for creating or updating a Department / Degree Course master record."""

    name: str = Field(..., min_length=2, max_length=100)
    program_level: ProgramLevel = "UG"
    code: Optional[str] = Field(default=None, max_length=20)
    description: Optional[str] = Field(default=None, max_length=255)
    is_active: bool = True

    @field_validator("name", mode="before")
    @classmethod
    def strip_name(cls, value: object) -> object:
        """Trim surrounding whitespace from department name."""
        return value.strip() if isinstance(value, str) else value

    @field_validator("code", "description", mode="before")
    @classmethod
    def normalize_optionals(cls, value: object) -> object:
        """Convert blank optional strings to None and uppercase short codes."""
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed if trimmed else None
        return value

    @field_validator("code")
    @classmethod
    def uppercase_code(cls, value: Optional[str]) -> Optional[str]:
        """Standardize department codes to uppercase (e.g., CS, COM)."""
        return value.upper() if value else None


class DepartmentResponse(BaseModel):
    """Department / Degree Course master record returned by API endpoints."""

    department_id: int
    name: str
    program_level: ProgramLevel
    code: Optional[str] = None
    description: Optional[str] = None
    is_active: bool
    member_count: int = 0
    created_at: datetime
    updated_at: datetime


class DesignationCreate(BaseModel):
    """Payload for creating or updating a Designation master record."""

    name: str = Field(..., min_length=2, max_length=100)
    # Default program level applied when registering a member under this designation
    program_level: ProgramLevel = "UG"
    max_books_allowed: int = Field(default=3, ge=1, le=50)
    loan_days: int = Field(default=14, ge=1, le=365)
    is_active: bool = True

    @field_validator("name", mode="before")
    @classmethod
    def strip_name(cls, value: object) -> object:
        """Trim surrounding whitespace from designation name."""
        return value.strip() if isinstance(value, str) else value


class DesignationResponse(BaseModel):
    """Designation master record returned by API endpoints."""

    designation_id: int
    name: str
    program_level: ProgramLevel
    max_books_allowed: int
    loan_days: int
    is_active: bool
    member_count: int = 0
    created_at: datetime
    updated_at: datetime


class BookCategoryCreate(BaseModel):
    """Payload for creating or updating a Book Category master record."""

    name: str = Field(..., min_length=2, max_length=100)
    shelf_prefix: Optional[str] = Field(default=None, max_length=20)
    description: Optional[str] = Field(default=None, max_length=255)
    is_active: bool = True

    @field_validator("name", mode="before")
    @classmethod
    def strip_name(cls, value: object) -> object:
        """Trim surrounding whitespace from category name."""
        return value.strip() if isinstance(value, str) else value

    @field_validator("shelf_prefix", "description", mode="before")
    @classmethod
    def normalize_optionals(cls, value: object) -> object:
        """Convert blank optional strings to None."""
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed if trimmed else None
        return value


class BookCategoryResponse(BaseModel):
    """Book category master record returned by API endpoints."""

    category_id: int
    name: str
    shelf_prefix: Optional[str] = None
    description: Optional[str] = None
    is_active: bool
    book_count: int = 0
    created_at: datetime
    updated_at: datetime


class MasterAllResponse(BaseModel):
    """Combined payload returning setup readiness and all 3 master lists."""

    overview: MasterSetupOverview
    departments: List[DepartmentResponse]
    designations: List[DesignationResponse]
    categories: List[BookCategoryResponse]
