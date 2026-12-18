"""Tests for Member Management CRUD, email uniqueness, UG/PG departments, and profile history."""


def test_members_require_authentication(client):
    assert client.get("/api/members").status_code == 401


def test_member_crud_and_department_filtering(auth_client, unique_email, cleanup_records):
    payload = {
        "full_name": "Pytest Member",
        "email": unique_email,
        "phone_number": "+91-9811223344",
        "program_level": "PG",
        "department": "Data Science",
        "address": "100 Test Avenue",
        "registration_date": "2026-12-15",
        "membership_status": "active",
    }
    create_res = auth_client.post("/api/members", json=payload)
    assert create_res.status_code == 201
    created = create_res.json()
    member_id = created["member_id"]
    cleanup_records["member_ids"].append(member_id)
    assert created["program_level"] == "PG"
    assert created["department"] == "Data Science"

    dup_res = auth_client.post("/api/members", json={**payload, "email": unique_email.upper()})
    assert dup_res.status_code == 409

    dept_res = auth_client.get("/api/members/departments?program_level=PG")
    assert dept_res.status_code == 200
    assert "Data Science" in dept_res.json()

    filter_res = auth_client.get("/api/members?program_level=PG&department=Data%20Science")
    assert filter_res.status_code == 200
    assert any(item["member_id"] == member_id for item in filter_res.json()["items"])

    detail_res = auth_client.get(f"/api/members/{member_id}")
    assert detail_res.status_code == 200
    assert detail_res.json()["borrowing_history"] == []

    update_res = auth_client.put(
        f"/api/members/{member_id}",
        json={**payload, "membership_status": "suspended"},
    )
    assert update_res.status_code == 200
    assert update_res.json()["membership_status"] == "suspended"

    del_res = auth_client.delete(f"/api/members/{member_id}")
    assert del_res.status_code == 200
    cleanup_records["member_ids"].remove(member_id)
