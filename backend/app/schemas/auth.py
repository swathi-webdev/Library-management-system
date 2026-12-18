"""Pydantic schemas for authentication and password management."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, model_validator


class LoginRequest(BaseModel):
    """Credentials submitted on the admin login form."""

    # Require non-empty username/password before hitting the database
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=1, max_length=128)


class UserProfile(BaseModel):
    """Public-safe authenticated user details returned to the frontend."""

    # Note: password_hash is intentionally omitted from this response model
    user_id: int
    username: str
    full_name: str
    email: Optional[str] = None
    role: str
    member_id: Optional[int] = None
    is_active: bool
    created_at: datetime


class AuthResponse(BaseModel):
    """Response returned after successful login."""

    message: str
    user: UserProfile


class CreateAdminRequest(BaseModel):
    """Payload for creating a new administrator account (requires existing admin JWT)."""

    username: str = Field(..., min_length=3, max_length=50, pattern=r"^[A-Za-z0-9_.-]+$")
    full_name: str = Field(..., min_length=2, max_length=100)
    email: Optional[str] = Field(default=None, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @model_validator(mode="after")
    def validate_admin_passwords(self) -> "CreateAdminRequest":
        """Ensure new admin confirmation password matches."""
        if self.password != self.confirm_password:
            raise ValueError("Password and confirmation password do not match.")
        return self


class MessageResponse(BaseModel):
    """Standard status message response."""

    message: str
