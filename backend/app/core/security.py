"""Password hashing, JWT token management, and FastAPI auth dependencies."""

from datetime import datetime, timedelta, timezone
from typing import Callable, Optional, Sequence

import bcrypt
import jwt
from fastapi import Cookie, Depends, Header, HTTPException, status
from jwt import InvalidTokenError

from app.core.config import get_settings
from app.repositories.user_repository import get_user_by_id

ACCESS_TOKEN_COOKIE_NAME = "access_token"


def hash_password(plain_password: str) -> str:
    """Hash a plain-text password using bcrypt with a generated salt."""
    password_bytes = plain_password.encode("utf-8")
    salt = bcrypt.gensalt(rounds=12)
    hashed_bytes = bcrypt.hashpw(password_bytes, salt)
    return hashed_bytes.decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plain-text password against a stored bcrypt hash."""
    if not plain_password or not password_hash:
        return False
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            password_hash.encode("utf-8"),
        )
    except ValueError:
        return False


def _get_jwt_secret() -> str:
    """Fetch the JWT signing secret from environment settings or fail loudly."""
    settings = get_settings()
    if not settings.jwt_secret_key or settings.jwt_secret_key.startswith("replace_with_"):
        raise RuntimeError(
            "JWT_SECRET_KEY is not configured. Set a strong secret in backend/.env."
        )
    return settings.jwt_secret_key


def create_access_token(user_id: int, username: str, role: str) -> str:
    """Create a signed JWT access token containing user identity and role claims."""
    settings = get_settings()
    secret_key = _get_jwt_secret()
    issued_at = datetime.now(timezone.utc)
    expires_at = issued_at + timedelta(minutes=settings.access_token_expire_minutes)

    payload = {
        "sub": str(user_id),
        "username": username,
        "role": role,
        "iat": int(issued_at.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    return jwt.encode(payload, secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token."""
    settings = get_settings()
    secret_key = _get_jwt_secret()
    try:
        payload = jwt.decode(
            token,
            secret_key,
            algorithms=[settings.jwt_algorithm],
        )
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    if not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is missing subject claim.",
        )
    return payload


def _extract_bearer_token(authorization: Optional[str]) -> Optional[str]:
    """Extract JWT token from an Authorization: Bearer <token> header if provided."""
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None
    return token.strip()


def get_current_user(
    access_token_cookie: Optional[str] = Cookie(default=None, alias=ACCESS_TOKEN_COOKIE_NAME),
    authorization: Optional[str] = Header(default=None),
) -> dict:
    """Validate the request's JWT (from HttpOnly cookie or Bearer header) and load the user."""
    # Prefer the HttpOnly cookie set by /api/auth/login, with Bearer header fallback for API clients
    token = access_token_cookie or _extract_bearer_token(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )

    payload = decode_access_token(token)
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user identifier in authentication token.",
        ) from exc

    # Re-verify user existence and active status on each request so deactivated admins lose access immediately
    user = get_user_by_id(user_id)
    if not user or not user["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive or no longer exists.",
        )
    return user


def require_roles(allowed_roles: Sequence[str]) -> Callable[[dict], dict]:
    """Dependency factory enforcing role-based authorization (admin now, member later)."""

    def role_checker(current_user: dict = Depends(get_current_user)) -> dict:
        if current_user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return current_user

    return role_checker


get_current_admin = require_roles(["admin"])
