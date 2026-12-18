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


def test_create_and_list_admin_accounts(auth_client):
    import uuid
    from app.core.database import get_db_connection

    username = f"testadmin_{uuid.uuid4().hex[:6]}"
    create_res = auth_client.post(
        "/api/auth/admins",
        json={
            "username": username,
            "full_name": "Pytest Secondary Admin",
            "email": f"{username}@library.local",
            "password": "Secondary#123",
            "confirm_password": "Secondary#123",
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["username"] == username
    assert "password_hash" not in created

    try:
        list_res = auth_client.get("/api/auth/admins")
        assert list_res.status_code == 200
        assert any(item["username"] == username for item in list_res.json())
    finally:
        with get_db_connection(commit_on_exit=True) as conn:
            cur = conn.cursor()
            try:
                cur.execute("DELETE FROM users WHERE user_id = %s", (created["user_id"],))
            finally:
                cur.close()
