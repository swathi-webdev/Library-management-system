"""Business logic for Book Management operations."""

import json
import math
import re
from typing import Optional

from fastapi import HTTPException, status

from app.repositories import book_repository
from app.schemas.book import BookCreate, BookUpdate

_LIB_BARCODE_RE = re.compile(r"\b(LIB-\d+)\b", re.IGNORECASE)
_ISBN_PREFIX_RE = re.compile(r"ISBN(?:-1[03])?\s*[:#-]?\s*([0-9Xx-]{10,20})", re.IGNORECASE)
_BOOK_URL_RE = re.compile(r"/books/(\d+)(?:[/?#]|$)")


def _extract_scan_candidates(raw_scan_code: str) -> tuple[list[str], Optional[int]]:
    """
    Extract candidate barcode/ISBN tokens and optional book_id from scanned
    1D barcodes or 2D QR payloads (plain codes, JSON objects, ISBN prefixes, or URLs).
    """
    cleaned = raw_scan_code.strip()
    candidates: list[str] = []
    book_id_candidate: Optional[int] = None

    if cleaned:
        candidates.append(cleaned)

    # Handle JSON-encoded QR payloads such as {"barcode":"LIB-000001"}
    if cleaned.startswith("{") and cleaned.endswith("}"):
        try:
            parsed = json.loads(cleaned)
            if isinstance(parsed, dict):
                for key in ("barcode", "code", "isbn"):
                    val = parsed.get(key)
                    if isinstance(val, str) and val.strip():
                        candidates.append(val.strip())
                if parsed.get("book_id") is not None:
                    book_id_candidate = int(parsed["book_id"])
        except (ValueError, TypeError):
            pass

    lib_match = _LIB_BARCODE_RE.search(cleaned)
    if lib_match:
        candidates.append(lib_match.group(1).upper())

    isbn_match = _ISBN_PREFIX_RE.search(cleaned)
    if isbn_match:
        candidates.append(isbn_match.group(1).strip())

    url_match = _BOOK_URL_RE.search(cleaned)
    if url_match:
        book_id_candidate = int(url_match.group(1))

    # Deduplicate while preserving order
    unique_candidates = list(dict.fromkeys(candidates))
    return unique_candidates, book_id_candidate


def list_books(
    search: Optional[str] = None,
    category: Optional[str] = None,
    availability: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> dict:
    """Fetch paginated books matching optional search, category, and availability filters."""
    items, total = book_repository.list_books(
        search=search,
        category=category,
        availability=availability,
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


def list_book_categories() -> list[str]:
    """Return distinct book categories for filter dropdowns."""
    return book_repository.get_distinct_categories()


def get_book_details(book_id: int) -> dict:
    """Retrieve a single book or raise 404 if it does not exist."""
    book = book_repository.get_book_by_id(book_id)
    if not book:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Book with ID {book_id} was not found.",
        )
    return book


def lookup_book_by_barcode_or_isbn(scan_code: str) -> dict:
    """Look up a single book by scanned barcode, QR payload, or ISBN, raising 404 if unmatched."""
    cleaned = scan_code.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Barcode or ISBN value cannot be empty.",
        )

    candidates, book_id_candidate = _extract_scan_candidates(cleaned)
    for candidate in candidates:
        book = book_repository.lookup_book_by_scan_code(candidate)
        if book:
            return book

    if book_id_candidate is not None:
        book = book_repository.get_book_by_id(book_id_candidate)
        if book:
            return book

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"No book found matching barcode, QR code, or ISBN '{cleaned}'.",
    )


def create_new_book(payload: BookCreate) -> dict:
    """Validate unique ISBN and barcode before persisting a new book record."""
    # Prevent duplicate ISBN entries regardless of hyphen formatting
    existing_isbn = book_repository.get_book_by_isbn(payload.isbn)
    if existing_isbn:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A book with ISBN '{payload.isbn}' already exists.",
        )

    # Prevent duplicate custom barcode entries when provided
    if payload.barcode:
        existing_barcode = book_repository.get_book_by_barcode(payload.barcode)
        if existing_barcode:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A book with barcode '{payload.barcode}' already exists.",
            )

    book_id = book_repository.create_book(payload.model_dump())
    return get_book_details(book_id)


def update_existing_book(book_id: int, payload: BookUpdate) -> dict:
    """Validate ISBN/barcode uniqueness and quantity constraints before updating a book."""
    existing_book = get_book_details(book_id)

    # Allow keeping the same ISBN on this book, but block collisions with other books
    duplicate_isbn = book_repository.get_book_by_isbn(payload.isbn)
    if duplicate_isbn and duplicate_isbn["book_id"] != book_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Another book already uses ISBN '{payload.isbn}'.",
        )

    if payload.barcode:
        duplicate_barcode = book_repository.get_book_by_barcode(payload.barcode)
        if duplicate_barcode and duplicate_barcode["book_id"] != book_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Another book already uses barcode '{payload.barcode}'.",
            )

    # Inventory guard: total copies cannot drop below copies currently out on loan
    active_issued_count = int(existing_book["active_issued_count"])
    if payload.total_quantity < active_issued_count:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Total quantity ({payload.total_quantity}) cannot be less than "
                f"currently issued copies ({active_issued_count})."
            ),
        )

    # Available copies cannot exceed (total_quantity - active_issued_count)
    max_allowed_available = payload.total_quantity - active_issued_count
    if payload.available_quantity > max_allowed_available:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Available quantity cannot exceed {max_allowed_available} because "
                f"{active_issued_count} copy/copies are currently issued."
            ),
        )

    book_repository.update_book(book_id, payload.model_dump())
    return get_book_details(book_id)


def remove_book(book_id: int) -> None:
    """Delete a book only if it has no active issue records or blocking history."""
    get_book_details(book_id)

    # Block deletion while copies are checked out
    active_issues = book_repository.count_active_issues_for_book(book_id)
    if active_issues > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot delete this book because {active_issues} copy/copies "
                "are currently issued to members."
            ),
        )

    # Preserve referential integrity with past issue/fine records (ON DELETE RESTRICT)
    total_issues = book_repository.count_total_issues_for_book(book_id)
    if total_issues > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Cannot delete this book because it is referenced by past borrowing "
                "records. Consider reducing its quantity instead."
            ),
        )

    book_repository.delete_book(book_id)
