"""Tests for Book Management CRUD, ISBN/barcode uniqueness, scan lookup, and delete protection."""


def test_books_require_authentication(client):
    assert client.get("/api/books").status_code == 401


def test_book_crud_barcode_lookup_and_duplicate_prevention(auth_client, unique_isbn, cleanup_records):
    payload = {
        "isbn": unique_isbn,
        "title": "Pytest Systems Architecture",
        "author": "Ada Lovelace",
        "category": "Computer Science",
        "publisher": "Tech Press",
        "published_year": 2024,
        "total_quantity": 3,
        "shelf_location": "TEST-A1",
        "description": "Integration test book.",
    }
    create_res = auth_client.post("/api/books", json=payload)
    assert create_res.status_code == 201
    created = create_res.json()
    book_id = created["book_id"]
    cleanup_records["book_ids"].append(book_id)
    assert created["available_quantity"] == 3
    expected_barcode = f"LIB-{book_id:06d}"
    assert created["barcode"] == expected_barcode

    # Duplicate hyphenated ISBN rejected
    hyphenated = f"{unique_isbn[:3]}-{unique_isbn[3:7]}-{unique_isbn[7:]}"
    dup_res = auth_client.post("/api/books", json={**payload, "isbn": hyphenated})
    assert dup_res.status_code == 409

    # Duplicate barcode rejected
    dup_barcode_res = auth_client.post(
        "/api/books",
        json={**payload, "isbn": f"978{unique_isbn[3:]}", "barcode": expected_barcode},
    )
    assert dup_barcode_res.status_code == 409

    # Barcode & QR lookup resolves by LIB-XXXXXX, ISBN, query param, and QR JSON payload
    lookup_by_barcode = auth_client.get(f"/api/books/lookup/{expected_barcode}")
    assert lookup_by_barcode.status_code == 200
    assert lookup_by_barcode.json()["book_id"] == book_id

    lookup_by_isbn = auth_client.get(f"/api/books/lookup/{hyphenated}")
    assert lookup_by_isbn.status_code == 200
    assert lookup_by_isbn.json()["book_id"] == book_id

    lookup_by_query = auth_client.get("/api/books/lookup", params={"code": expected_barcode})
    assert lookup_by_query.status_code == 200
    assert lookup_by_query.json()["book_id"] == book_id

    lookup_by_qr_json = auth_client.get(
        "/api/books/lookup",
        params={"code": f'{{"barcode":"{expected_barcode}"}}'},
    )
    assert lookup_by_qr_json.status_code == 200
    assert lookup_by_qr_json.json()["book_id"] == book_id

    # Search & filter finds created book
    list_res = auth_client.get(f"/api/books?search={expected_barcode}&availability=available")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    # Update book
    update_res = auth_client.put(
        f"/api/books/{book_id}",
        json={**payload, "title": "Pytest Systems Architecture 2nd Ed", "available_quantity": 3},
    )
    assert update_res.status_code == 200
    assert update_res.json()["title"] == "Pytest Systems Architecture 2nd Ed"

    # Delete succeeds when no issues exist
    del_res = auth_client.delete(f"/api/books/{book_id}")
    assert del_res.status_code == 200
    cleanup_records["book_ids"].remove(book_id)
