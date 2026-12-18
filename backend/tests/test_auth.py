"""Tests for admin authentication, JWT cookie protection, and password change."""

from app.core.config import get_settings


def test_protected_auth_me_requires_authentication(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_invalid_login_rejected(client):
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "wrong-password-123"},
    )
    assert response.status_code == 401


def test_login_me_and_logout_flow(client):
    settings = get_settings()
    login_res = client.post(
        "/api/auth/login",
        json={
            "username": settings.initial_admin_username,
            "password": settings.initial_admin_password,
        },
    )
    assert login_res.status_code == 200
    user = login_res.json()["user"]
    assert user["username"] == settings.initial_admin_username
    assert "password_hash" not in user

    me_res = client.get("/api/auth/me")
    assert me_res.status_code == 200
    assert me_res.json()["role"] == "admin"

    logout_res = client.post("/api/auth/logout")
    assert logout_res.status_code == 200

    post_logout_me = client.get("/api/auth/me")
    assert post_logout_me.status_code == 401


def test_change_password_validation_and_roundtrip(auth_client):
    settings = get_settings()
    original_password = settings.initial_admin_password
    temp_password = "TempAdmin#98765"

    bad_current = auth_client.post(
        "/api/auth/change-password",
        json={
            "current_password": "incorrect-password",
            "new_password": temp_password,
            "confirm_password": temp_password,
        },
    )
    assert bad_current.status_code == 400

    mismatch = auth_client.post(
        "/api/auth/change-password",
        json={
            "current_password": original_password,
            "new_password": temp_password,
            "confirm_password": "Different#12345",
        },
    )
    assert mismatch.status_code == 422

    change_res = auth_client.post(
        "/api/auth/change-password",
        json={
            "current_password": original_password,
            "new_password": temp_password,
            "confirm_password": temp_password,
        },
    )
    assert change_res.status_code == 200

    # Restore original password so other tests and local .env remain consistent
    restore_res = auth_client.post(
        "/api/auth/change-password",
        json={
            "current_password": temp_password,
            "new_password": original_password,
            "confirm_password": original_password,
        },
    )
    assert restore_res.status_code == 200
