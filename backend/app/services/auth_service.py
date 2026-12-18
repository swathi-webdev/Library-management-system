"""Authentication business logic for login and password management."""

from typing import Optional

from fastapi import HTTPException, status

from app.core.security import create_access_token, hash_password, verify_password
from app.repositories.user_repository import (
    create_admin_user,
    get_user_by_email,
    get_user_by_id,
    get_user_by_username,
    list_admin_users,
)


def to_public_user_profile(user_record: dict) -> dict:
    """Strip sensitive fields such as password_hash before returning user data."""
    return {
        "user_id": user_record["user_id"],
        "username": user_record["username"],
        "full_name": user_record["full_name"],
        "email": user_record.get("email"),
        "role": user_record["role"],
        "member_id": user_record.get("member_id"),
        "is_active": bool(user_record["is_active"]),
        "created_at": user_record["created_at"],
    }


def authenticate_admin(username: str, password: str) -> tuple[str, dict]:
    """Verify admin credentials and return a signed JWT token and public profile."""
    normalized_username = username.strip()
    user = get_user_by_username(normalized_username)

    # Return identical error on missing user or bad password to avoid username enumeration
    if not user or not verify_password(password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    if not user["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated.",
        )

    # Enforce admin role for this portal (member role is reserved for future member login)
    if user["role"] != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access is required to sign in here.",
        )

    # Sign a short-lived JWT containing user_id, username, and role
    access_token = create_access_token(
        user_id=user["user_id"],
        username=user["username"],
        role=user["role"],
    )
    return access_token, to_public_user_profile(user)


def list_admins() -> list[dict]:
    """Return all admin accounts with password hashes stripped."""
    return list_admin_users()


def create_new_admin(
    username: str,
    full_name: str,
    email: Optional[str],
    password: str,
) -> dict:
    """Create a new active admin account with bcrypt password hashing."""
    cleaned_username = username.strip()
    cleaned_full_name = full_name.strip()
    cleaned_email = email.strip().lower() if email and email.strip() else None

    if get_user_by_username(cleaned_username):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Username '{cleaned_username}' is already taken.",
        )

    if cleaned_email and get_user_by_email(cleaned_email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Email '{cleaned_email}' is already linked to another account.",
        )

    password_hash = hash_password(password)
    user_id = create_admin_user(
        username=cleaned_username,
        full_name=cleaned_full_name,
        email=cleaned_email,
        password_hash=password_hash,
    )
    created = get_user_by_id(user_id)
    return to_public_user_profile(created)
