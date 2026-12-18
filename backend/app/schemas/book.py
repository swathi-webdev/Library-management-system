"""Pydantic schemas for Book Management requests, responses, and barcode metadata."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator, model_validator


class BookBase(BaseModel):
    """Shared book fields and validation rules."""

    # Required catalog identifiers and metadata
    isbn: str = Field(..., min_length=10, max_length=20)
    # Optional custom barcode; if left blank on create, repository assigns LIB-XXXXXX
    barcode: Optional[str] = Field(default=None, max_length=50)
    title: str = Field(..., min_length=1, max_length=255)
    author: str = Field(..., min_length=1, max_length=150)
    category: str = Field(..., min_length=1, max_length=100)
    publisher: Optional[str] = Field(default=None, max_length=150)
    published_year: Optional[int] = Field(default=None, ge=1450, le=2100)
    # Inventory counts: total_quantity must be >= 1; available_quantity defaults on create
    total_quantity: int = Field(..., ge=1, le=100000)
    available_quantity: Optional[int] = Field(default=None, ge=0, le=100000)
    shelf_location: Optional[str] = Field(default=None, max_length=50)
    description: Optional[str] = Field(default=None, max_length=5000)

    @field_validator("isbn", "title", "author", "category", mode="before")
    @classmethod
    def strip_required_strings(cls, value: object) -> object:
        """Trim surrounding whitespace from required text fields."""
        # Run before length checks so whitespace-only values are rejected
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("barcode", "publisher", "shelf_location", "description", mode="before")
    @classmethod
    def normalize_optional_strings(cls, value: object) -> object:
        """Convert blank optional strings to None."""
        # Persist SQL NULL instead of empty strings for optional text columns
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed if trimmed else None
        return value

    @field_validator("isbn")
    @classmethod
    def validate_isbn_format(cls, value: str) -> str:
        """Ensure ISBN contains valid characters (10 or 13 digits, hyphens, or X)."""
        # Strip formatting hyphens/spaces before checking standard ISBN-10 / ISBN-13 length
        cleaned = value.replace("-", "").replace(" ", "")
        if len(cleaned) not in (10, 13):
            raise ValueError("ISBN must contain 10 or 13 characters (excluding hyphens).")
        if not all(ch.isdigit() or ch.upper() == "X" for ch in cleaned):
            raise ValueError("ISBN may only contain digits, hyphens, or 'X'.")
        return value


class BookCreate(BookBase):
    """Payload for adding a new book to the catalog."""

    @model_validator(mode="after")
    def validate_quantities(self) -> "BookCreate":
        """Default available_quantity to total_quantity and verify inventory bounds."""
        # When adding a new title, all purchased copies start as available unless specified
        if self.available_quantity is None:
            self.available_quantity = self.total_quantity
        if self.available_quantity > self.total_quantity:
            raise ValueError("Available quantity cannot exceed total quantity.")
        return self


class BookUpdate(BookBase):
    """Payload for updating an existing book's details and inventory."""

    # Require explicit available_quantity on edits so inventory adjustments are intentional
    available_quantity: int = Field(..., ge=0, le=100000)

    @model_validator(mode="after")
    def validate_quantities(self) -> "BookUpdate":
        """Verify available_quantity does not exceed total_quantity."""
        if self.available_quantity > self.total_quantity:
            raise ValueError("Available quantity cannot exceed total quantity.")
        return self


class BookResponse(BaseModel):
    """Book record returned by API endpoints, including barcode and active loans."""

    book_id: int
    isbn: str
    barcode: Optional[str] = None
    title: str
    author: str
    category: str
    publisher: Optional[str] = None
    published_year: Optional[int] = None
    total_quantity: int
    available_quantity: int
    shelf_location: Optional[str] = None
    description: Optional[str] = None
    active_issued_count: int = 0
    created_at: datetime
    updated_at: datetime


class BookListResponse(BaseModel):
    """Paginated list of books matching search and filter criteria."""

    items: List[BookResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
