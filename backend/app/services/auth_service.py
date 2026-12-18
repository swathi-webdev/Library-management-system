"""Authentication business logic for login and password management."""

from fastapi import HTTPException, status

from app.core.security import create_access_token, hash_password, verify_password
from app.repositories.user_repository import (
    get_user_by_id,
    get_user_by_username,
    update_user_password,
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


def change_user_password(user_id: int, current_password: str, new_password: str) -> None:
    """Verify current password, hash the new password with bcrypt, and persist it."""
    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account not found.",
        )

    # Verify the existing password before allowing a password rotation
    if not verify_password(current_password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    # Hash with bcrypt (never store plain-text passwords)
    new_password_hash = hash_password(new_password)
    updated = update_user_password(user_id=user_id, new_password_hash=new_password_hash)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update password. Please try again.",
        )
