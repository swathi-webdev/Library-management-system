"""Book Management API endpoints protected by admin JWT authentication."""

from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_admin
from app.schemas.auth import MessageResponse
from app.schemas.book import BookCreate, BookListResponse, BookResponse, BookUpdate
from app.services import book_service

# Attach get_current_admin to the router so every endpoint here requires a valid admin JWT
router = APIRouter(
    prefix="/api/books",
    tags=["Books"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=BookListResponse)
def get_books(
    search: Optional[str] = Query(default=None, max_length=120),
    category: Optional[str] = Query(default=None, max_length=100),
    availability: Optional[Literal["available", "unavailable"]] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
) -> dict:
    """List books with optional search, category/availability filters, and pagination."""
    return book_service.list_books(
        search=search,
        category=category,
        availability=availability,
        page=page,
        page_size=page_size,
    )


# Note: /categories and /lookup/{scan_code} are registered before /{book_id}
# so FastAPI matches literal subpaths before attempting integer path parsing.
@router.get("/categories", response_model=list[str])
def get_book_categories() -> list[str]:
    """Return distinct book categories present in the catalog."""
    return book_service.list_book_categories()


@router.get("/lookup", response_model=BookResponse)
def lookup_book_by_query(
    code: str = Query(..., min_length=1, max_length=255),
) -> dict:
    """Resolve a scanned barcode, QR code payload, or ISBN via query parameter."""
    return book_service.lookup_book_by_barcode_or_isbn(code)


@router.get("/lookup/{scan_code:path}", response_model=BookResponse)
def lookup_book_by_scan(scan_code: str) -> dict:
    """Resolve a scanned barcode (LIB-XXXXXX), QR payload, or ISBN via path parameter."""
    return book_service.lookup_book_by_barcode_or_isbn(scan_code)


@router.post("", response_model=BookResponse, status_code=status.HTTP_201_CREATED)
def create_book(payload: BookCreate) -> dict:
    """Create a new book in the library catalog."""
    return book_service.create_new_book(payload)


@router.get("/{book_id}", response_model=BookResponse)
def get_book(book_id: int) -> dict:
    """Retrieve full details for a single book by ID."""
    return book_service.get_book_details(book_id)


@router.put("/{book_id}", response_model=BookResponse)
def update_book(book_id: int, payload: BookUpdate) -> dict:
    """Update an existing book's details and copy quantities."""
    return book_service.update_existing_book(book_id, payload)


@router.delete("/{book_id}", response_model=MessageResponse)
def delete_book(book_id: int) -> dict:
    """Delete a book if it has no active issue or borrowing history records."""
    book_service.remove_book(book_id)
    return {"message": "Book deleted successfully."}
