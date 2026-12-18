"""Business logic for Master Data management (Departments, Designations, Book Categories)."""

from typing import Optional

from fastapi import HTTPException, status

from app.repositories import master_repository
from app.schemas.master import BookCategoryCreate, DepartmentCreate, DesignationCreate


def get_all_masters() -> dict:
    """Return setup readiness counts plus all department, designation, and category masters."""
    return {
        "overview": master_repository.get_setup_overview(),
        "departments": master_repository.list_departments(),
        "designations": master_repository.list_designations(),
        "categories": master_repository.list_categories(),
    }


def list_departments(
    active_only: bool = False,
    program_level: Optional[str] = None,
) -> list[dict]:
    """Return department/course master rows optionally scoped by program level."""
    return master_repository.list_departments(
        active_only=active_only,
        program_level=program_level,
    )


def create_department(payload: DepartmentCreate) -> dict:
    """Validate unique department name/code and create a new department master."""
    duplicate = master_repository.find_department_duplicate(payload.name, payload.code)
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Department '{payload.name}' or code '{payload.code}' already exists.",
        )
    department_id = master_repository.create_department(payload.model_dump())
    return master_repository.get_department_by_id(department_id)


def update_department(department_id: int, payload: DepartmentCreate) -> dict:
    """Validate uniqueness and update an existing department master."""
    if not master_repository.get_department_by_id(department_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Department #{department_id} was not found.",
        )

    duplicate = master_repository.find_department_duplicate(
        payload.name, payload.code, exclude_id=department_id
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Another department already uses name '{payload.name}' or code '{payload.code}'.",
        )

    master_repository.update_department(department_id, payload.model_dump())
    return master_repository.get_department_by_id(department_id)


def remove_department(department_id: int) -> None:
    """Delete a department master only if no members are assigned to it."""
    existing = master_repository.get_department_by_id(department_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Department #{department_id} was not found.",
        )
    if existing["member_count"] > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot delete department '{existing['name']}' because "
                f"{existing['member_count']} member(s) belong to it. Deactivate it instead."
            ),
        )
    master_repository.delete_department(department_id)


def list_designations(active_only: bool = False) -> list[dict]:
    """Return designation master rows."""
    return master_repository.list_designations(active_only=active_only)


def create_designation(payload: DesignationCreate) -> dict:
    """Validate unique designation name and create a new designation master."""
    if master_repository.find_designation_by_name(payload.name):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Designation '{payload.name}' already exists.",
        )
    designation_id = master_repository.create_designation(payload.model_dump())
    return master_repository.get_designation_by_id(designation_id)


def update_designation(designation_id: int, payload: DesignationCreate) -> dict:
    """Validate uniqueness and update an existing designation master."""
    if not master_repository.get_designation_by_id(designation_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Designation #{designation_id} was not found.",
        )
    if master_repository.find_designation_by_name(payload.name, exclude_id=designation_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Another designation already uses name '{payload.name}'.",
        )
    master_repository.update_designation(designation_id, payload.model_dump())
    return master_repository.get_designation_by_id(designation_id)


def remove_designation(designation_id: int) -> None:
    """Delete a designation master only if no members are assigned to it."""
    existing = master_repository.get_designation_by_id(designation_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Designation #{designation_id} was not found.",
        )
    if existing["member_count"] > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot delete designation '{existing['name']}' because "
                f"{existing['member_count']} member(s) use it. Deactivate it instead."
            ),
        )
    master_repository.delete_designation(designation_id)


def list_categories(active_only: bool = False) -> list[dict]:
    """Return book category master rows."""
    return master_repository.list_categories(active_only=active_only)


def create_category(payload: BookCategoryCreate) -> dict:
    """Validate unique category name and create a new book category master."""
    if master_repository.find_category_by_name(payload.name):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Book category '{payload.name}' already exists.",
        )
    category_id = master_repository.create_category(payload.model_dump())
    return master_repository.get_category_by_id(category_id)


def update_category(category_id: int, payload: BookCategoryCreate) -> dict:
    """Validate uniqueness and update an existing book category master."""
    if not master_repository.get_category_by_id(category_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Book category #{category_id} was not found.",
        )
    if master_repository.find_category_by_name(payload.name, exclude_id=category_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Another book category already uses name '{payload.name}'.",
        )
    master_repository.update_category(category_id, payload.model_dump())
    return master_repository.get_category_by_id(category_id)


def remove_category(category_id: int) -> None:
    """Delete a book category master only if no books are assigned to it."""
    existing = master_repository.get_category_by_id(category_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Book category #{category_id} was not found.",
        )
    if existing["book_count"] > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot delete category '{existing['name']}' because "
                f"{existing['book_count']} book(s) belong to it. Deactivate it instead."
            ),
        )
    master_repository.delete_category(category_id)
