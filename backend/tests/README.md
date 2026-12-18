# Backend REST API Test Suite (`backend/tests/`)

This folder contains end-to-end **Pytest + FastAPI `TestClient` (`httpx`)** integration tests that exercise every REST API endpoint directly against your live MySQL database and automatically clean up any test rows afterward.

---

## 1. How the REST API Tests Work ([conftest.py](file:///d:/Library_Management/backend/tests/conftest.py))

1. **`client` fixture (Unauthenticated):**
   - Wraps the FastAPI `app` in `TestClient(app)` so tests can send real HTTP requests (`GET`, `POST`, `PUT`, `DELETE`) without manually starting Uvicorn.
   - Used to verify that protected endpoints reject unauthenticated requests with `401 Unauthorized`.

2. **`auth_client` fixture (Authenticated Admin):**
   - Calls `POST /api/auth/login` using `INITIAL_ADMIN_USERNAME` and `INITIAL_ADMIN_PASSWORD` from `backend/.env`.
   - `TestClient` automatically stores the returned `HttpOnly` `access_token` cookie and sends it on every subsequent request—mirroring how the React browser client authenticates.

3. **`unique_isbn` & `unique_email` fixtures:**
   - Generate randomized valid test identifiers (`979...` ISBN-13 and `test.<hex>@example.com`) so tests never collide with real catalog or member rows.

4. **`cleanup_records` fixture:**
   - Tracks IDs created during a test (`issue_ids`, `book_ids`, `member_ids`) and deletes them from MySQL in foreign-key-safe order (`fine_payments` → `book_issues` → `books` → `members`) after the test finishes.

---

## 2. Test Files in This Folder

| Test File | What It Tests |
| --- | --- |
| [test_health.py](file:///d:/Library_Management/backend/tests/test_health.py) | `GET /api/health` MySQL connectivity and table count (`>= 5`). |
| [test_auth.py](file:///d:/Library_Management/backend/tests/test_auth.py) | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, invalid login (`401`), and `POST /api/auth/change-password` roundtrip. |
| [test_books.py](file:///d:/Library_Management/backend/tests/test_books.py) | Book CRUD, `LIB-XXXXXX` auto-barcode generation, duplicate ISBN/barcode (`409`), and `GET /api/books/lookup/{scan_code}` by barcode and ISBN. |
| [test_members.py](file:///d:/Library_Management/backend/tests/test_members.py) | Member CRUD, case-insensitive duplicate email (`409`), UG/PG program level & department filtering, and `GET /api/members/departments`. |
| [test_masters.py](file:///d:/Library_Management/backend/tests/test_masters.py) | `GET /api/masters/overview`, Departments/Designations/Categories CRUD, duplicate checks (`409`), and in-use delete protection (`409`). |
| [test_circulation_and_fines.py](file:///d:/Library_Management/backend/tests/test_circulation_and_fines.py) | Inactive member block (`400`), atomic stock decrement/restore, out-of-stock block (`409`), ₹5/day overdue fine calculation, overpayment guard (`400`), and append-only partial/full fine payments. |
| [test_reports.py](file:///d:/Library_Management/backend/tests/test_reports.py) | `GET /api/reports/dashboard` KPIs/chart data and all 6 report endpoints (`books`, `issued-books`, `overdue-books`, `member-history`, `fine-collections`). |

---

## 3. Running the REST API Tests

### Run all tests
```powershell
cd d:\Library_Management\backend
uv run pytest -v
```

### Run a single test file
```powershell
cd d:\Library_Management\backend
uv run pytest tests/test_books.py -v
```

### Interactive REST API Testing in Browser
When the backend is running (`uv run uvicorn app.main:app --reload --port 8000`), open FastAPI's interactive Swagger UI:
- **Swagger UI:** http://localhost:8000/docs (Sign in first via `POST /api/auth/login` so your browser stores the `access_token` cookie, then test any protected endpoint with **Try it out**.)
- **ReDoc:** http://localhost:8000/redoc
- **OpenAPI JSON:** http://localhost:8000/openapi.json
