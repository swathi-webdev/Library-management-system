"""Master Data API endpoints (Departments, Designations, Book Categories, Setup Overview)."""

from typing import Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_admin
from app.schemas.auth import MessageResponse
from app.schemas.master import (
    BookCategoryCreate,
    BookCategoryResponse,
    DepartmentCreate,
    DepartmentResponse,
    DesignationCreate,
    DesignationResponse,
    MasterAllResponse,
)
from app.schemas.member import ProgramLevel
from app.services import master_service

# All Master setup endpoints require an authenticated admin session
router = APIRouter(
    prefix="/api/masters",
    tags=["Masters"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("/overview", response_model=MasterAllResponse)
def get_masters_overview() -> dict:
    """Return setup readiness counts along with all Departments, Designations, and Categories."""
    return master_service.get_all_masters()


@router.get("/departments", response_model=list[DepartmentResponse])
def get_departments(
    active_only: bool = Query(default=False),
    program_level: Optional[ProgramLevel] = Query(default=None),
) -> list[dict]:
    """List department/degree course master records optionally filtered by program level."""
    return master_service.list_departments(
        active_only=active_only,
        program_level=program_level,
    )


@router.post("/departments", response_model=DepartmentResponse, status_code=status.HTTP_201_CREATED)
def create_department(payload: DepartmentCreate) -> dict:
    """Create a new department master."""
    return master_service.create_department(payload)


@router.put("/departments/{department_id}", response_model=DepartmentResponse)
def update_department(department_id: int, payload: DepartmentCreate) -> dict:
    """Update an existing department master."""
    return master_service.update_department(department_id, payload)


@router.delete("/departments/{department_id}", response_model=MessageResponse)
def delete_department(department_id: int) -> dict:
    """Delete an unused department master."""
    master_service.remove_department(department_id)
    return {"message": "Department deleted successfully."}


@router.get("/designations", response_model=list[DesignationResponse])
def get_designations(active_only: bool = Query(default=False)) -> list[dict]:
    """List designation master records."""
    return master_service.list_designations(active_only=active_only)


@router.post("/designations", response_model=DesignationResponse, status_code=status.HTTP_201_CREATED)
def create_designation(payload: DesignationCreate) -> dict:
    """Create a new designation master."""
    return master_service.create_designation(payload)


@router.put("/designations/{designation_id}", response_model=DesignationResponse)
def update_designation(designation_id: int, payload: DesignationCreate) -> dict:
    """Update an existing designation master."""
    return master_service.update_designation(designation_id, payload)


@router.delete("/designations/{designation_id}", response_model=MessageResponse)
def delete_designation(designation_id: int) -> dict:
    """Delete an unused designation master."""
    master_service.remove_designation(designation_id)
    return {"message": "Designation deleted successfully."}


@router.get("/categories", response_model=list[BookCategoryResponse])
def get_categories(active_only: bool = Query(default=False)) -> list[dict]:
    """List book category master records."""
    return master_service.list_categories(active_only=active_only)


@router.post("/categories", response_model=BookCategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(payload: BookCategoryCreate) -> dict:
    """Create a new book category master."""
    return master_service.create_category(payload)


@router.put("/categories/{category_id}", response_model=BookCategoryResponse)
def update_category(category_id: int, payload: BookCategoryCreate) -> dict:
    """Update an existing book category master."""
    return master_service.update_category(category_id, payload)


@router.delete("/categories/{category_id}", response_model=MessageResponse)
def delete_category(category_id: int) -> dict:
    """Delete an unused book category master."""
    master_service.remove_category(category_id)
    return {"message": "Book category deleted successfully."}
