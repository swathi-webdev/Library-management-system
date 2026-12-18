"""Securely seed or create admin login credentials using bcrypt password hashing."""

import argparse
from getpass import getpass
from pathlib import Path
import sys
from typing import Optional

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings
from app.core.security import hash_password
from app.repositories.user_repository import upsert_admin_user


def seed_admin_account(
    username: Optional[str] = None,
    full_name: Optional[str] = None,
    email: Optional[str] = None,
    plain_password: Optional[str] = None,
) -> None:
    """Create or update an admin account in MySQL with a bcrypt-hashed password."""
    settings = get_settings()
    using_custom_username = bool(username and username.strip() != settings.initial_admin_username)

    target_username = (username or settings.initial_admin_username).strip()
    target_full_name = (full_name or settings.initial_admin_full_name).strip()
    target_email = (email if email is not None else settings.initial_admin_email).strip() or None

    if not target_username or len(target_username) < 3:
        raise ValueError("Username must be at least 3 characters long.")

    # When seeding the default admin from .env, fall back to INITIAL_ADMIN_PASSWORD
    effective_password = plain_password
    if not effective_password and not using_custom_username:
        effective_password = settings.initial_admin_password

    # Never accept placeholder passwords; prompt securely via getpass when interactive
    if not effective_password or effective_password.startswith("replace_with_"):
        if not sys.stdin.isatty():
            raise ValueError(
                "No password provided. Pass --password or configure INITIAL_ADMIN_PASSWORD in backend/.env."
            )
        effective_password = getpass(f"Enter password for admin '{target_username}': ")
        confirm_password = getpass("Confirm password: ")
        if effective_password != confirm_password:
            raise ValueError("Entered passwords do not match.")

    if len(effective_password) < 8:
        raise ValueError("Admin password must be at least 8 characters long.")

    # Hash with bcrypt before writing to MySQL
    password_hash = hash_password(effective_password)
    user_id = upsert_admin_user(
        username=target_username,
        full_name=target_full_name,
        email=target_email,
        password_hash=password_hash,
    )
    print(f"Admin account '{target_username}' (user_id={user_id}) saved securely with bcrypt.")


def parse_args() -> argparse.Namespace:
    """Parse optional CLI flags for creating custom admin login credentials."""
    parser = argparse.ArgumentParser(
        description="Seed initial admin from .env or create a new admin login account."
    )
    parser.add_argument("--username", help="Admin username (defaults to INITIAL_ADMIN_USERNAME)")
    parser.add_argument("--full-name", help="Admin full name (defaults to INITIAL_ADMIN_FULL_NAME)")
    parser.add_argument("--email", help="Admin email address (defaults to INITIAL_ADMIN_EMAIL)")
    parser.add_argument("--password", help="Admin password (if omitted, prompts securely)")
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    seed_admin_account(
        username=args.username,
        full_name=args.full_name,
        email=args.email,
        plain_password=args.password,
    )
