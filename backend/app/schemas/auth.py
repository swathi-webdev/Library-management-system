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


class ChangePasswordRequest(BaseModel):
    """Payload for changing the currently authenticated user's password."""

    current_password: str = Field(..., min_length=1, max_length=128)
    # Enforce at least 8 characters for new admin passwords
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @model_validator(mode="after")
    def validate_passwords_match(self) -> "ChangePasswordRequest":
        """Ensure new password confirmation matches and differs from current password."""
        # Compare confirmation and ensure the admin does not reuse the old password
        if self.new_password != self.confirm_password:
            raise ValueError("New password and confirmation password do not match.")
        if self.new_password == self.current_password:
            raise ValueError("New password must be different from your current password.")
        return self


class MessageResponse(BaseModel):
    """Standard status message response."""

    message: str
