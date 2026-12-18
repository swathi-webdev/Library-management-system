"""End-to-end tests for book issue/return transactions and append-only fine payments."""


def test_issue_return_fine_calculation_and_partial_payments(
    auth_client, unique_isbn, unique_email, cleanup_records
):
    book_res = auth_client.post(
        "/api/books",
        json={
            "isbn": unique_isbn,
            "title": "Circulation Test Book",
            "author": "Grace Hopper",
            "category": "Computer Science",
            "total_quantity": 1,
            "available_quantity": 1,
        },
    )
    assert book_res.status_code == 201
    book_id = book_res.json()["book_id"]
    cleanup_records["book_ids"].append(book_id)

    active_member_res = auth_client.post(
        "/api/members",
        json={
            "full_name": "Active Borrower",
            "email": unique_email,
            "phone_number": "9876501234",
            "program_level": "UG",
            "department": "Computer Science",
            "registration_date": "2026-12-01",
            "membership_status": "active",
        },
    )
    assert active_member_res.status_code == 201
    active_member_id = active_member_res.json()["member_id"]
    cleanup_records["member_ids"].append(active_member_id)

    inactive_member_res = auth_client.post(
        "/api/members",
        json={
            "full_name": "Inactive Patron",
            "email": f"inactive.{unique_email}",
            "phone_number": "9876501235",
            "program_level": "PG",
            "department": "Mathematics",
            "registration_date": "2026-12-01",
            "membership_status": "inactive",
        },
    )
    assert inactive_member_res.status_code == 201
    inactive_member_id = inactive_member_res.json()["member_id"]
    cleanup_records["member_ids"].append(inactive_member_id)

    # Inactive member cannot borrow
    blocked_inactive = auth_client.post(
        "/api/issues",
        json={
            "book_id": book_id,
            "member_id": inactive_member_id,
            "issue_date": "2026-12-01",
            "return_due_date": "2026-12-10",
        },
    )
    assert blocked_inactive.status_code == 400

    # Active member borrows the only copy
    issue_res = auth_client.post(
        "/api/issues",
        json={
            "book_id": book_id,
            "member_id": active_member_id,
            "issue_date": "2026-12-01",
            "return_due_date": "2026-12-10",
        },
    )
    assert issue_res.status_code == 201
    issue_id = issue_res.json()["issue_id"]
    cleanup_records["issue_ids"].append(issue_id)

    # Available quantity dropped to 0
    assert auth_client.get(f"/api/books/{book_id}").json()["available_quantity"] == 0

    # Active issue blocks deleting book or member
    assert auth_client.delete(f"/api/books/{book_id}").status_code == 409
    assert auth_client.delete(f"/api/members/{active_member_id}").status_code == 409

    # Out-of-stock book cannot be issued again
    out_of_stock_res = auth_client.post(
        "/api/issues",
        json={
            "book_id": book_id,
            "member_id": active_member_id,
            "issue_date": "2026-12-05",
            "return_due_date": "2026-12-12",
        },
    )
    assert out_of_stock_res.status_code == 409

    # Live ₹5/day overdue fine accrues automatically even before the book is returned
    live_member_fines = auth_client.get(f"/api/fines/member/{active_member_id}").json()
    assert len(live_member_fines["fine_issues"]) == 1
    assert live_member_fines["fine_issues"][0]["status"] == "issued"
    assert float(live_member_fines["fine_issues"][0]["fine_amount"]) >= 5.0
    assert float(live_member_fines["summary"]["total_outstanding"]) >= 5.0

    # Return 4 days late => ₹20.00 fine
    return_res = auth_client.post(
        f"/api/issues/{issue_id}/return",
        json={"actual_return_date": "2026-12-14"},
    )
    assert return_res.status_code == 200
    assert float(return_res.json()["fine_amount"]) == 20.0
    assert auth_client.get(f"/api/books/{book_id}").json()["available_quantity"] == 1

    # Partial payment ₹8.00
    pay1 = auth_client.post(
        "/api/fines/payments",
        json={"issue_id": issue_id, "amount_paid": "8.00", "payment_method": "upi"},
    )
    assert pay1.status_code == 201
    assert pay1.json()["payment_status"] == "partial"

    # Overpayment ₹15.00 rejected (> ₹12.00 remaining)
    overpay = auth_client.post(
        "/api/fines/payments",
        json={"issue_id": issue_id, "amount_paid": "15.00", "payment_method": "cash"},
    )
    assert overpay.status_code == 400

    # Final payment ₹12.00
    pay2 = auth_client.post(
        "/api/fines/payments",
        json={"issue_id": issue_id, "amount_paid": "12.00", "payment_method": "cash"},
    )
    assert pay2.status_code == 201
    assert pay2.json()["payment_status"] == "paid"

    # Both payment records remain intact in append-only history
    member_fines = auth_client.get(f"/api/fines/member/{active_member_id}").json()
    assert len(member_fines["payment_history"]) == 2
    assert float(member_fines["summary"]["total_outstanding"]) == 0.0
