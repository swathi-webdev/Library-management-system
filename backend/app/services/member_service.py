"""Business logic for Member Management operations."""

import math
from typing import Optional

from fastapi import HTTPException, status

from app.repositories import member_repository
from app.schemas.member import MemberCreate, MemberUpdate


def list_members(
    search: Optional[str] = None,
    membership_status: Optional[str] = None,
    program_level: Optional[str] = None,
    department: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> dict:
    """Return paginated members matching search, status, program level, and department."""
    items, total = member_repository.list_members(
        search=search,
        membership_status=membership_status,
        program_level=program_level,
        department=department,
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


def list_departments(
    program_level: Optional[str] = None,
    membership_status: Optional[str] = None,
) -> list[str]:
    """Return distinct departments optionally filtered by program level or status."""
    return member_repository.get_distinct_departments(
        program_level=program_level,
        membership_status=membership_status,
    )


def get_member_details(member_id: int) -> dict:
    """Fetch full member profile including borrowing history and fine summary."""
    member = member_repository.get_member_by_id(member_id)
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Member with ID {member_id} was not found.",
        )

    history = member_repository.get_member_borrowing_history(member_id)
    member["borrowing_history"] = history
    return member


def create_new_member(payload: MemberCreate) -> dict:
    """Validate unique email and register a new library member."""
    # Prevent duplicate registrations using the same email address
    existing = member_repository.get_member_by_email(payload.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A member with email '{payload.email}' already exists.",
        )

    member_id = member_repository.create_member(payload.model_dump())
    return member_repository.get_member_by_id(member_id)


def update_existing_member(member_id: int, payload: MemberUpdate) -> dict:
    """Validate member existence and email uniqueness before updating."""
    existing_member = member_repository.get_member_by_id(member_id)
    if not existing_member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Member with ID {member_id} was not found.",
        )

    # Ensure updated email does not belong to a different member
    duplicate_email = member_repository.get_member_by_email(payload.email)
    if duplicate_email and duplicate_email["member_id"] != member_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Another member already uses email '{payload.email}'.",
        )

    member_repository.update_member(member_id, payload.model_dump())
    return member_repository.get_member_by_id(member_id)


def remove_member(member_id: int) -> None:
    """Delete a member only if they have no active loans or borrowing history."""
    existing_member = member_repository.get_member_by_id(member_id)
    if not existing_member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Member with ID {member_id} was not found.",
        )

    # Prevent removing a member who still holds library books
    active_issues = member_repository.count_active_issues_for_member(member_id)
    if active_issues > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot delete this member because they currently have {active_issues} "
                "unreturned book(s)."
            ),
        )

    # Preserve historical loan/payment audit trail; admins should mark inactive instead
    total_issues = member_repository.count_total_issues_for_member(member_id)
    if total_issues > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Cannot delete this member because they have past borrowing records. "
                "Set membership status to Inactive instead."
            ),
        )

    member_repository.delete_member(member_id)
