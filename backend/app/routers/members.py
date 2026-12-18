"""Member Management API endpoints protected by admin JWT authentication."""

from typing import Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_admin
from app.schemas.auth import MessageResponse
from app.schemas.member import (
    MemberCreate,
    MemberDetailResponse,
    MemberListResponse,
    MemberResponse,
    MemberUpdate,
    MembershipStatus,
    ProgramLevel,
)
from app.services import member_service

# Every member endpoint requires an authenticated admin session
router = APIRouter(
    prefix="/api/members",
    tags=["Members"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=MemberListResponse)
def get_members(
    search: Optional[str] = Query(default=None, max_length=120),
    membership_status: Optional[MembershipStatus] = Query(default=None),
    program_level: Optional[ProgramLevel] = Query(default=None),
    department: Optional[str] = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
) -> dict:
    """List members with search, status, UG/PG program level, department, and pagination."""
    return member_service.list_members(
        search=search,
        membership_status=membership_status,
        program_level=program_level,
        department=department,
        page=page,
        page_size=page_size,
    )


# Registered before /{member_id} so '/departments' is not parsed as a member_id integer
@router.get("/departments", response_model=list[str])
def get_member_departments(
    program_level: Optional[ProgramLevel] = Query(default=None),
    membership_status: Optional[MembershipStatus] = Query(default=None),
) -> list[str]:
    """Return distinct departments optionally filtered by UG/PG program level or status."""
    return member_service.list_departments(
        program_level=program_level,
        membership_status=membership_status,
    )


@router.post("", response_model=MemberResponse, status_code=status.HTTP_201_CREATED)
def create_member(payload: MemberCreate) -> dict:
    """Register a new library member."""
    return member_service.create_new_member(payload)


@router.get("/{member_id}", response_model=MemberDetailResponse)
def get_member(member_id: int) -> dict:
    """Retrieve a member's profile, borrowing history, and outstanding fines."""
    return member_service.get_member_details(member_id)


@router.put("/{member_id}", response_model=MemberResponse)
def update_member(member_id: int, payload: MemberUpdate) -> dict:
    """Update an existing member's details or membership status."""
    return member_service.update_existing_member(member_id, payload)


@router.delete("/{member_id}", response_model=MessageResponse)
def delete_member(member_id: int) -> dict:
    """Delete a member if they have no active loans or borrowing history."""
    member_service.remove_member(member_id)
    return {"message": "Member deleted successfully."}
