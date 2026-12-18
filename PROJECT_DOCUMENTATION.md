# Library Management System — Project & Code Documentation

A full-stack commercial-grade **Library Management System** designed for small college and public libraries. Built with **React (Vite + Tailwind CSS)**, **Python (FastAPI + Pydantic + uv)**, and **MySQL** using **direct parameterized SQL queries** (no SQLAlchemy, no Alembic).

---

## 1. Architecture Overview

The application follows a strict 3-tier layered architecture:

1. **Presentation Layer (`Frontend/src/`)**
   - React 19 SPA with Tailwind CSS v4 (Emerald Green `#047857` / `#064E3B` + Warm Cream `#F8F7F2` theme).
   - Axios client (`services/api.js`) configured with `withCredentials: true` and 401 session-expiry interception.
   - Recharts for monthly issue/return charts, `jsbarcode` for Code128 label generation, and `html5-qrcode` for webcam/USB barcode scanning.

2. **API & Business Logic Layer (`backend/app/`)**
   - **Routers (`routers/`)**: Validate HTTP input/query parameters with Pydantic and enforce admin JWT authentication (`Depends(get_current_admin)`).
   - **Services (`services/`)**: Implement domain rules (ISBN/barcode uniqueness, UG/PG department filtering, active membership checks, ₹5/day overdue fine calculation, partial payment checks).
   - **Repositories (`repositories/`)**: Execute direct parameterized SQL queries (`%s` placeholders) and explicit row-locked transactions (`FOR UPDATE`) via `mysql-connector-python`.

3. **Data Layer (`backend/sql/` & MySQL)**
   - Normalized InnoDB relational schema with foreign keys (`ON DELETE RESTRICT` on circulation/payments), unique constraints, check constraints, and indexes.

---

## 2. Database Schema (`backend/sql/database.sql`)

```mermaid
erDiagram
    MEMBERS ||--o{ USERS : "optional future login"
    MEMBERS ||--o{ BOOK_ISSUES : borrows
    BOOKS ||--o{ BOOK_ISSUES : "issued in"
    USERS ||--o{ BOOK_ISSUES : issues
    BOOK_ISSUES ||--o{ FINE_PAYMENTS : settles
    MEMBERS ||--o{ FINE_PAYMENTS : pays
    USERS ||--o{ FINE_PAYMENTS : records
```

### Tables

1. **`members`**
   - Stores patron profiles: `member_id` (PK), `full_name`, `email` (UNIQUE), `phone_number`, `program_level` (`UG`, `PG`, `Faculty`, `Other`), `department`, `address`, `registration_date`, `membership_status` (`active`, `inactive`, `suspended`).
   - Composite index `idx_members_program_dept (program_level, department)` speeds up UG/PG department cascading filters.

2. **`users`**
   - Stores login accounts: `user_id` (PK), `username` (UNIQUE), `full_name`, `email` (UNIQUE), `password_hash` (bcrypt), `role` (`admin` or `member`), `member_id` (FK -> `members`), `is_active`.
   - Currently restricted to `admin` login; `role` and `member_id` keep the schema ready for future member self-service login.

3. **`books`**
   - Stores catalog inventory: `book_id` (PK), `isbn` (UNIQUE), `barcode` (UNIQUE, auto-generated `LIB-000001` if omitted), `title`, `author`, `category`, `publisher`, `published_year`, `total_quantity`, `available_quantity`, `shelf_location`, `description`.
   - Enforces `CHECK (available_quantity <= total_quantity)`.

4. **`book_issues`**
   - Tracks borrowing & returns: `issue_id` (PK), `book_id` (FK -> `books`), `member_id` (FK -> `members`), `issued_by` (FK -> `users`), `issue_date`, `return_due_date`, `actual_return_date`, `status` (`issued` / `returned`), `fine_amount`, `notes`.
   - Enforces `CHECK (return_due_date >= issue_date)` and `CHECK (fine_amount >= 0.00)`.

5. **`fine_payments`**
   - Append-only payment ledger: `payment_id` (PK), `issue_id` (FK -> `book_issues`), `member_id` (FK -> `members`), `recorded_by` (FK -> `users`), `fine_amount`, `amount_paid`, `payment_date`, `payment_method` (`cash`, `upi`, `card`, `bank_transfer`, `other`), `payment_status` (`partial`, `paid`), `remarks`.

---

## 3. Codebase Breakdown

### Backend (`backend/`)

| File | Responsibility |
| --- | --- |
| [app/main.py](file:///d:/Library_Management/backend/app/main.py) | Creates FastAPI app, configures CORS, exposes `/api/health`, and mounts all 6 routers. |
| [app/core/config.py](file:///d:/Library_Management/backend/app/core/config.py) | Loads environment variables (`MYSQL_*`, `JWT_*`, `CORS_ORIGINS`, `INITIAL_ADMIN_*`) via `pydantic-settings`. |
| [app/core/database.py](file:///d:/Library_Management/backend/app/core/database.py) | Manages `MySQLConnectionPool`, `get_db_connection(commit_on_exit=...)` transaction context manager, and `check_database_health()`. |
| [app/core/security.py](file:///d:/Library_Management/backend/app/core/security.py) | `bcrypt` hashing/verification, PyJWT access token generation/decoding, `get_current_user`, `require_roles`, and `get_current_admin`. |
| [app/schemas/](file:///d:/Library_Management/backend/app/schemas) | Pydantic request/response validation (`auth.py`, `book.py`, `member.py`, `issue.py`, `fine.py`, `report.py`). |
| [app/repositories/user_repository.py](file:///d:/Library_Management/backend/app/repositories/user_repository.py) | Parameterized SQL queries for user lookup, password update, and admin upsert. |
| [app/repositories/book_repository.py](file:///d:/Library_Management/backend/app/repositories/book_repository.py) | Book search/filtering, duplicate ISBN/barcode checks, `lookup_book_by_scan_code()`, auto-barcode generation, and delete guards. |
| [app/repositories/member_repository.py](file:///d:/Library_Management/backend/app/repositories/member_repository.py) | Member search, `UG`/`PG` & department filtering, distinct department query, borrowing history, and live fine balance calculation. |
| [app/repositories/issue_repository.py](file:///d:/Library_Management/backend/app/repositories/issue_repository.py) | Atomic `issue_book_transaction()` and `return_book_transaction()` with `FOR UPDATE` row locking and ₹5/day overdue calculation. |
| [app/repositories/fine_repository.py](file:///d:/Library_Management/backend/app/repositories/fine_repository.py) | Fine totals, outstanding/paid queries, and append-only `record_fine_payment_transaction()` supporting partial payments. |
| [app/repositories/report_repository.py](file:///d:/Library_Management/backend/app/repositories/report_repository.py) | Dashboard KPIs, 6-month circulation series, most borrowed books, recent activities, and 6 filterable reports. |
| [scripts/init_db.py](file:///d:/Library_Management/backend/scripts/init_db.py) | Applies `database.sql`, ensures `program_level`/`department`/`barcode` columns exist, and loads `seed.sql`. |
| [scripts/seed_admin.py](file:///d:/Library_Management/backend/scripts/seed_admin.py) | Secure CLI tool to seed or create admin accounts with `bcrypt`-hashed passwords. |
| [tests/](file:///d:/Library_Management/backend/tests) | `pytest` integration test suite covering health, auth, books, members, circulation, fines, and reports. |

### Frontend (`Frontend/src/`)

| File / Folder | Responsibility |
| --- | --- |
| [services/api.js](file:///d:/Library_Management/Frontend/src/services/api.js) | Shared Axios instance with `withCredentials: true` and 401 session expiration handler. |
| `services/*Service.js` | Domain API wrappers (`authService`, `bookService`, `memberService`, `issueService`, `fineService`, `reportService`). |
| [context/AuthContext.jsx](file:///d:/Library_Management/Frontend/src/context/AuthContext.jsx) | Restores session via `/api/auth/me` and provides `login` / `logout` actions. |
| [components/ProtectedRoute.jsx](file:///d:/Library_Management/Frontend/src/components/ProtectedRoute.jsx) | Guards authenticated routes and redirects unauthenticated users to `/login`. |
| [components/Sidebar.jsx](file:///d:/Library_Management/Frontend/src/components/Sidebar.jsx) & [Navbar.jsx](file:///d:/Library_Management/Frontend/src/components/Navbar.jsx) | Sticky Emerald sidebar, sticky top bar with full date display, global book search, live overdue alerts bell, admin badge, and logout. |
| [components/BarcodeDisplay.jsx](file:///d:/Library_Management/Frontend/src/components/BarcodeDisplay.jsx) | Renders Code128 SVG barcodes (`jsbarcode`) and opens printable barcode stickers. |
| [components/BarcodeScannerModal.jsx](file:///d:/Library_Management/Frontend/src/components/BarcodeScannerModal.jsx) | Dual-mode scanner supporting USB/keyboard-wedge scanners and live webcam scanning (`html5-qrcode`). |
| [components/MonthlyCirculationChart.jsx](file:///d:/Library_Management/Frontend/src/components/MonthlyCirculationChart.jsx) | Recharts bar chart comparing monthly books issued vs returned. |
| `pages/` | Separate pages for Login, Dashboard, Books (List/Add/Edit/Details), Members (List/Add/Edit/Details), Issue Book, Issued Books, Return Books, Fine Management, Reports, and Change Password. |

---

## 4. Key Workflows & SQL Logic Explained

### A. Authentication & JWT Protection
- **Login (`POST /api/auth/login`)**: Verifies username and bcrypt hash (`verify_password`), issues an HS256 JWT signed with `JWT_SECRET_KEY` from `.env`, and sets an `HttpOnly`, `SameSite=lax` cookie named `access_token`.
- **Protected Requests**: `get_current_user` reads the cookie (or `Authorization: Bearer` fallback), decodes the JWT, and checks `users.is_active = 1` in MySQL.

### B. Atomic Book Issue & Return Transactions
- **Issuing (`issue_book_transaction`)**:
  1. Locks the member row (`SELECT ... FROM members WHERE member_id = %s FOR UPDATE`) and checks `membership_status = 'active'`.
  2. Locks the book row (`SELECT ... FROM books WHERE book_id = %s FOR UPDATE`) and verifies `available_quantity > 0`.
  3. Prevents duplicate active loans (`WHERE book_id = %s AND member_id = %s AND status = 'issued'`).
  4. Inserts the `book_issues` row and executes `UPDATE books SET available_quantity = available_quantity - 1`.
- **Returning (`return_book_transaction`)**:
  1. Locks the `book_issues` row, verifies `status = 'issued'` and `actual_return_date >= issue_date`.
  2. Computes `overdue_days = max((actual_return_date - return_due_date).days, 0)` and `fine_amount = overdue_days * 5.00` (₹5/day).
  3. Updates `book_issues` to `status = 'returned'` and restores `books.available_quantity + 1`.

### C. Append-Only Partial & Full Fine Payments
- `record_fine_payment_transaction()` locks `book_issues`, sums prior `fine_payments` for that `issue_id`, rejects payments exceeding the remaining balance, and inserts a new row (`payment_status = 'partial'` or `'paid'`) without overwriting previous payment history.

### D. UG / PG Department Cascading & Barcode Scanning
- **Members & Issue Book**: Members carry `program_level` (`UG`, `PG`, `Faculty`, `Other`) and `department`. On **Issue Book**, choosing a Program Level narrows the Department dropdown, which narrows the active Member dropdown.
- **Barcode Generation & Scanning**: New books automatically receive a unique `LIB-XXXXXX` Code128 barcode if no custom barcode is supplied. Scanning either `LIB-XXXXXX` or an ISBN-10/13 via USB scanner or webcam calls `GET /api/books/lookup/{scan_code}` to jump to Book Details, pre-select a book on Issue Book, or open the Return modal on Return Books.

---

## 5. Complete REST API Reference

| Group | Method & Path | Purpose |
| --- | --- | --- |
| **System** | `GET /api/health` | API status and MySQL connectivity/table count |
| **Auth** | `POST /api/auth/login` | Admin sign-in (sets HttpOnly JWT cookie) |
| | `POST /api/auth/logout` | Clears authentication cookie |
| | `GET /api/auth/me` | Current authenticated admin profile |
| | `POST /api/auth/change-password` | Verify current password and update bcrypt hash |
| **Books** | `GET /api/books` | Search/filter/paginated books list |
| | `GET /api/books/categories` | Distinct book categories |
| | `GET /api/books/lookup/{scan_code}` | Lookup book by `barcode` or `isbn` |
| | `POST /api/books` | Add book (prevents duplicate ISBN/barcode) |
| | `GET /api/books/{book_id}` | Single book details + active loan count |
| | `PUT /api/books/{book_id}` | Update book details & quantities |
| | `DELETE /api/books/{book_id}` | Delete book (blocked if active/past issues exist) |
| **Members** | `GET /api/members` | Search/filter members by status, level, department |
| | `GET /api/members/departments` | Distinct departments (scoped by `program_level`) |
| | `POST /api/members` | Register member |
| | `GET /api/members/{member_id}` | Member profile, borrowing history, fine balance |
| | `PUT /api/members/{member_id}` | Update member details |
| | `DELETE /api/members/{member_id}` | Delete member (blocked if issues exist) |
| **Issues** | `GET /api/issues` | List issues (search by member/book/barcode/ID) |
| | `GET /api/issues/overdue` | Currently overdue loans |
| | `POST /api/issues` | Issue book (atomic transaction) |
| | `GET /api/issues/{issue_id}` | Single issue record |
| | `POST /api/issues/{issue_id}/return` | Return book & compute ₹5/day overdue fine |
| **Fines** | `GET /api/fines` | Outstanding/paid fine ledger + totals |
| | `GET /api/fines/payments` | Append-only payment transaction history |
| | `POST /api/fines/payments` | Record partial or full payment |
| | `GET /api/fines/member/{member_id}` | Member-scoped fine summary & history |
| **Reports** | `GET /api/reports/dashboard` | Live KPIs, 6-month chart data, top books, recent activity |
| | `GET /api/reports/books` | All Books / Available Books report |
| | `GET /api/reports/issued-books` | Issued Books report |
| | `GET /api/reports/overdue-books` | Overdue Books report |
| | `GET /api/reports/member-history` | Member Borrowing History report |
| | `GET /api/reports/fine-collections` | Fine Collection report |

---

## 6. How to Create Login Credentials, Run, and Test

- **Create/update default admin from `backend/.env`:**
  ```powershell
  cd backend
  uv run python scripts/seed_admin.py
  ```
- **Create an additional admin user interactively:**
  ```powershell
  cd backend
  uv run python scripts/seed_admin.py --username librarian1 --full-name "Head Librarian" --email librarian1@college.edu
  ```
- **Run Backend & Frontend:**
  ```powershell
  # Terminal 1
  cd backend
  uv run uvicorn app.main:app --reload --port 8000

  # Terminal 2
  cd Frontend
  npm run dev
  ```
- **Run Tests & Quality Checks:**
  ```powershell
  cd backend
  uv run pytest -v

  cd ..\Frontend
  npm run lint
  npm run build
  ```
