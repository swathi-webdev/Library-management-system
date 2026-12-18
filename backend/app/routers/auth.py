"""Authentication API endpoints (login, logout, current profile, change password)."""

from fastapi import APIRouter, Depends, Response

from app.core.config import get_settings
from app.core.security import ACCESS_TOKEN_COOKIE_NAME, get_current_admin
from app.schemas.auth import (
    AuthResponse,
    ChangePasswordRequest,
    LoginRequest,
    MessageResponse,
    UserProfile,
)
from app.services.auth_service import (
    authenticate_admin,
    change_user_password,
    to_public_user_profile,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, response: Response) -> dict:
    """Authenticate an admin user and store the JWT in an HttpOnly cookie."""
    access_token, user_profile = authenticate_admin(
        username=payload.username,
        password=payload.password,
    )
    settings = get_settings()
    # Only mark cookie Secure over HTTPS in production so localhost HTTP dev works cleanly
    is_production = settings.app_env.lower() == "production"

    # Store the JWT in an HttpOnly cookie so browser JavaScript cannot read or leak it
    response.set_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=is_production,
        samesite="lax",
        max_age=settings.access_token_expire_minutes * 60,
        path="/",
    )

    return {
        "message": "Login successful.",
        "user": user_profile,
    }


@router.post("/logout", response_model=MessageResponse)
def logout(response: Response) -> dict:
    """Clear the HttpOnly authentication cookie to log the user out."""
    response.delete_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        path="/",
        samesite="lax",
    )
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserProfile)
def get_me(current_admin: dict = Depends(get_current_admin)) -> dict:
    """Return the currently authenticated admin user's profile."""
    return to_public_user_profile(current_admin)


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    current_admin: dict = Depends(get_current_admin),
) -> dict:
    """Change the password for the currently authenticated admin user."""
    change_user_password(
        user_id=current_admin["user_id"],
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    return {"message": "Password updated successfully."}
