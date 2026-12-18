"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized settings backed by environment variables and .env file."""

    # General application metadata and CORS configuration
    app_name: str = "Library Management System"
    app_env: str = "development"
    cors_origins: str = "http://localhost:5173"

    # MySQL connection settings (never hardcode production passwords here)
    mysql_host: str = "localhost"
    mysql_port: int = 3306
    mysql_user: str = "root"
    mysql_password: str = ""
    mysql_database: str = "library_management"
    mysql_pool_size: int = 5
    # Set true when deploying with cloud MySQL providers that require TLS (Aiven, AWS RDS, TiDB)
    mysql_ssl_required: bool = False

    # JWT signing settings (jwt_secret_key must be provided via .env)
    jwt_secret_key: str = ""
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    # Use "lax" for localhost/same-origin proxy, or "none" when Frontend & Backend are on different HTTPS domains
    cookie_samesite: str = "lax"

    # Seed defaults read exclusively by scripts/seed_admin.py
    initial_admin_username: str = "admin"
    initial_admin_full_name: str = "Library Administrator"
    initial_admin_email: str = "admin@library.local"
    initial_admin_password: str = ""

    # Load variables from backend/.env and ignore unrelated system env vars
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        """Return parsed list of allowed CORS origins without trailing slashes."""
        # Split comma-separated origins and strip trailing slashes to match browser Origin headers
        return [
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance so .env is parsed once."""
    return Settings()
