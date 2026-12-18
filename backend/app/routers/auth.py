"""Authentication API endpoints (login, logout, current profile, admin accounts)."""

from fastapi import APIRouter, Depends, Response, status

from app.core.config import get_settings
from app.core.security import ACCESS_TOKEN_COOKIE_NAME, get_current_admin
from app.schemas.auth import (
    AuthResponse,
    CreateAdminRequest,
    LoginRequest,
    MessageResponse,
    UserProfile,
)
from app.services.auth_service import (
    authenticate_admin,
    create_new_admin,
    list_admins,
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
    samesite_mode = settings.cookie_samesite.lower()
    if samesite_mode not in ("lax", "strict", "none"):
        samesite_mode = "lax"

    # Store the JWT in an HttpOnly cookie so browser JavaScript cannot read or leak it
    response.set_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=is_production or samesite_mode == "none",
        samesite=samesite_mode,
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
    settings = get_settings()
    is_production = settings.app_env.lower() == "production"
    samesite_mode = settings.cookie_samesite.lower()
    if samesite_mode not in ("lax", "strict", "none"):
        samesite_mode = "lax"

    response.delete_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        path="/",
        secure=is_production or samesite_mode == "none",
        samesite=samesite_mode,
    )
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserProfile)
def get_me(current_admin: dict = Depends(get_current_admin)) -> dict:
    """Return the currently authenticated admin user's profile."""
    return to_public_user_profile(current_admin)


@router.get("/admins", response_model=list[UserProfile])
def get_admins(current_admin: dict = Depends(get_current_admin)) -> list[dict]:
    """List administrator accounts (authenticated admin access only)."""
    return list_admins()


@router.post("/admins", response_model=UserProfile, status_code=status.HTTP_201_CREATED)
def create_admin(
    payload: CreateAdminRequest,
    current_admin: dict = Depends(get_current_admin),
) -> dict:
    """Create a new administrator login account securely with bcrypt."""
    return create_new_admin(
        username=payload.username,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
    )
