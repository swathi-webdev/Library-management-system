"""Fine Management API endpoints protected by admin JWT authentication."""

from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_admin
from app.schemas.fine import (
    FineListResponse,
    FinePaymentCreate,
    FinePaymentListResponse,
    FinePaymentResponse,
    MemberFinesResponse,
)
from app.services import fine_service

# All fine management endpoints require an authenticated admin session
router = APIRouter(
    prefix="/api/fines",
    tags=["Fines"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=FineListResponse)
def get_fines(
    search: Optional[str] = Query(default=None, max_length=120),
    status_filter: Optional[Literal["outstanding", "paid", "all"]] = Query(
        default="outstanding", alias="status"
    ),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
) -> dict:
    """List assessed fines filtered by outstanding/paid/all and member/book search."""
    # Map 'all' UI filter to None so the repository returns both outstanding and paid fines
    effective_filter = None if status_filter == "all" else status_filter
    return fine_service.list_fines(
        search=search,
        status_filter=effective_filter,
        page=page,
        page_size=page_size,
    )


@router.get("/payments", response_model=FinePaymentListResponse)
def get_fine_payments(
    search: Optional[str] = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
) -> dict:
    """List append-only fine payment history records."""
    return fine_service.list_payment_history(
        search=search,
        page=page,
        page_size=page_size,
    )


@router.post("/payments", response_model=FinePaymentResponse, status_code=status.HTTP_201_CREATED)
def record_fine_payment(
    payload: FinePaymentCreate,
    current_admin: dict = Depends(get_current_admin),
) -> dict:
    """Record a full or partial fine payment without overwriting earlier payments."""
    return fine_service.record_payment(
        payload=payload,
        admin_user_id=current_admin["user_id"],
    )


@router.get("/member/{member_id}", response_model=MemberFinesResponse)
def get_member_fines(member_id: int) -> dict:
    """Get fine issues and payment history for a single library member."""
    return fine_service.get_member_fines(member_id)
