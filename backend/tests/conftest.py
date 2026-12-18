"""Shared pytest fixtures for end-to-end FastAPI + MySQL API testing."""

import uuid

from fastapi.testclient import TestClient
import pytest

from app.core.config import get_settings
from app.core.database import get_db_connection
from app.main import app


@pytest.fixture
def client() -> TestClient:
    """Unauthenticated FastAPI TestClient."""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def auth_client() -> TestClient:
    """FastAPI TestClient authenticated as the seeded admin via HttpOnly cookie."""
    settings = get_settings()
    with TestClient(app) as test_client:
        response = test_client.post(
            "/api/auth/login",
            json={
                "username": settings.initial_admin_username,
                "password": settings.initial_admin_password,
            },
        )
        assert response.status_code == 200, response.text
        yield test_client


@pytest.fixture
def unique_isbn() -> str:
    """Generate a valid unique 13-digit ISBN starting with 979 for isolated tests."""
    suffix = str(uuid.uuid4().int % 10**10).zfill(10)
    return f"979{suffix}"


@pytest.fixture
def unique_email() -> str:
    """Generate a unique member email address for isolated tests."""
    return f"test.{uuid.uuid4().hex[:10]}@example.com"


@pytest.fixture
def cleanup_records():
    """Track created test rows and remove them from MySQL in dependency-safe order."""
    tracker = {"issue_ids": [], "book_ids": [], "member_ids": []}
    yield tracker

    with get_db_connection(commit_on_exit=True) as conn:
        cursor = conn.cursor()
        try:
            for issue_id in tracker["issue_ids"]:
                cursor.execute("DELETE FROM fine_payments WHERE issue_id = %s", (issue_id,))
                cursor.execute("DELETE FROM book_issues WHERE issue_id = %s", (issue_id,))
            for book_id in tracker["book_ids"]:
                cursor.execute("DELETE FROM books WHERE book_id = %s", (book_id,))
            for member_id in tracker["member_ids"]:
                cursor.execute("DELETE FROM members WHERE member_id = %s", (member_id,))
        finally:
            cursor.close()
