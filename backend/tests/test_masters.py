"""Tests for Masters & Pre-Use Setup APIs (Departments, Designations, Book Categories)."""

import uuid


def test_masters_require_authentication(client):
    assert client.get("/api/masters/overview").status_code == 401


def test_masters_crud_overview_and_delete_protection(auth_client, unique_email, cleanup_records):
    suffix = uuid.uuid4().hex[:6].upper()
    dept_name = f"Robotics {suffix}"
    dept_code = f"RB{suffix[:4]}"
    desig_name = f"Visiting Fellow {suffix}"
    cat_name = f"Quantum {suffix}"

    # 1. Overview returns live counts and master lists
    overview_res = auth_client.get("/api/masters/overview")
    assert overview_res.status_code == 200
    assert overview_res.json()["overview"]["departments_count"] >= 1

    # 2. Department create with program_level (UG/PG/PhD/Diploma), filtering, duplicate check
    dept_res = auth_client.post(
        "/api/masters/departments",
        json={
            "name": dept_name,
            "program_level": "PhD",
            "code": dept_code,
            "description": "Test dept",
            "is_active": True,
        },
    )
    assert dept_res.status_code == 201
    assert dept_res.json()["program_level"] == "PhD"
    dept_id = dept_res.json()["department_id"]

    phd_depts = auth_client.get("/api/masters/departments?program_level=PhD").json()
    assert any(d["department_id"] == dept_id for d in phd_depts)

    assert (
        auth_client.post(
            "/api/masters/departments",
            json={"name": dept_name, "code": "OTHER1", "is_active": True},
        ).status_code
        == 409
    )

    # 3. Designation create & update
    desig_res = auth_client.post(
        "/api/masters/designations",
        json={
            "name": desig_name,
            "program_level": "Faculty",
            "max_books_allowed": 7,
            "loan_days": 30,
            "is_active": True,
        },
    )
    assert desig_res.status_code == 201
    desig_id = desig_res.json()["designation_id"]

    # 4. Book category create
    cat_res = auth_client.post(
        "/api/masters/categories",
        json={"name": cat_name, "shelf_prefix": "QM", "is_active": True},
    )
    assert cat_res.status_code == 201
    cat_id = cat_res.json()["category_id"]

    # 5. Assign member to department + designation; verify delete guard blocks removing used masters
    member_res = auth_client.post(
        "/api/members",
        json={
            "full_name": "Master Linked Member",
            "email": unique_email,
            "phone_number": "9876543000",
            "program_level": "Faculty",
            "department": dept_name,
            "designation": desig_name,
            "registration_date": "2026-12-15",
            "membership_status": "active",
        },
    )
    assert member_res.status_code == 201
    member_id = member_res.json()["member_id"]
    cleanup_records["member_ids"].append(member_id)

    assert auth_client.delete(f"/api/masters/departments/{dept_id}").status_code == 409
    assert auth_client.delete(f"/api/masters/designations/{desig_id}").status_code == 409

    # Remove test member first, then clean up created master records
    assert auth_client.delete(f"/api/members/{member_id}").status_code == 200
    cleanup_records["member_ids"].remove(member_id)

    assert auth_client.delete(f"/api/masters/departments/{dept_id}").status_code == 200
    assert auth_client.delete(f"/api/masters/designations/{desig_id}").status_code == 200
    assert auth_client.delete(f"/api/masters/categories/{cat_id}").status_code == 200
