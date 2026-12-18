# Startup, Backend Execution & End-to-End Workflow Guide

This guide explains **how to start the Library Management System**, **how the Python/FastAPI backend starts and processes requests**, and **the complete end-to-end daily workflow** from Admin login to Reports.

---

## 1. Prerequisites

Ensure the following are installed and running on your machine:

- **MySQL 8.0+ / MariaDB 10.11+** running on port `3306`
- **Python 3.12+** managed with **`uv`** (`uv --version`)
- **Node.js 20+ and npm** (`node --version`, `npm --version`)

---

## 2. How to Start the Project (Step-by-Step)

### Step 1: Configure Backend Environment (`backend/.env`)

Open a PowerShell terminal in `d:\Library_Management\backend`:

```powershell
cd d:\Library_Management\backend
uv sync
```

If `backend\.env` does not exist yet, copy `.env.example`:

```powershell
Copy-Item .env.example .env
```

Edit `backend\.env` and verify:
- `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`
- `JWT_SECRET_KEY` (set a long random secret string)
- `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_PASSWORD` (at least 8 characters)

### Step 2: Initialize the MySQL Database & Tables

Run the database initializer script. It executes [database.sql](file:///d:/Library_Management/backend/sql/database.sql), ensures `program_level`, `department`, and `barcode` columns exist, and loads sample books and members from [seed.sql](file:///d:/Library_Management/backend/sql/seed.sql):

```powershell
cd d:\Library_Management\backend
uv run python scripts/init_db.py
```

### Step 3: Create / Seed Admin Login Credentials

Run the secure admin seed script (hashes the password with `bcrypt` and stores it in the `users` table):

```powershell
cd d:\Library_Management\backend
uv run python scripts/seed_admin.py
```

To create an additional admin user interactively:

```powershell
uv run python scripts/seed_admin.py --username librarian1 --full-name "Head Librarian" --email librarian1@college.edu
```

### Step 4: Start the Backend Server (Terminal 1)

```powershell
cd d:\Library_Management\backend
uv run uvicorn app.main:app --reload --port 8000
```

Verify the backend is live:
- Health & MySQL check: `http://127.0.0.1:8000/api/health`
- Interactive Swagger API docs: `http://127.0.0.1:8000/docs`

### Step 5: Install & Start the Frontend Server (Terminal 2)

```powershell
cd d:\Library_Management\Frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## 3. How the Backend Code Starts & Runs Internally

When you execute `uv run uvicorn app.main:app --reload --port 8000`, Python executes the backend in this exact order:

```mermaid
flowchart TD
    A["uvicorn loads app.main:app"] --> B["app/core/config.py: get_settings() reads backend/.env"]
    B --> C["FastAPI app created + CORSMiddleware attached"]
    C --> D["Routers mounted: auth, books, members, issues, fines, reports"]
    D --> E["HTTP Request arrives from React (/api/...)"]
    E --> F["app/core/security.py: get_current_admin validates HttpOnly JWT cookie"]
    F --> G["app/schemas/*.py: Pydantic validates request body/query params"]
    G --> H["app/services/*.py: Business rules checked (ISBN, stock, ₹5/day fine)"]
    H --> I["app/repositories/*.py: get_db_connection() gets pooled MySQL connection"]
    I --> J["Parameterized SQL (%s) & FOR UPDATE transaction executes in MySQL"]
    J --> K["JSON response serialized via Pydantic response_model"]
```

### Layer-by-Layer Breakdown

1. **Startup ([app/main.py](file:///d:/Library_Management/backend/app/main.py))**
   - Calls `get_settings()` from [app/core/config.py](file:///d:/Library_Management/backend/app/core/config.py) to load `.env` values once (`@lru_cache`).
   - Registers `CORSMiddleware` so `http://localhost:5173` can send `withCredentials: true` cookies.
   - Mounts all domain routers (`auth.router`, `books.router`, `members.router`, `issues.router`, `fines.router`, `reports.router`) and defines `GET /api/health`.

2. **Authentication Guard ([app/core/security.py](file:///d:/Library_Management/backend/app/core/security.py))**
   - Protected routers declare `dependencies=[Depends(get_current_admin)]`.
   - On every request, `get_current_user()` extracts the JWT from the `access_token` HttpOnly cookie (or `Authorization: Bearer` header), verifies its signature/expiry using `JWT_SECRET_KEY`, and checks `users.is_active = 1` in MySQL.
   - `require_roles(["admin"])` verifies `user["role"] == "admin"`.

3. **Validation ([app/schemas/](file:///d:/Library_Management/backend/app/schemas))**
   - Pydantic v2 models validate inputs (e.g., ISBN-10/13 length, `return_due_date >= issue_date`, positive payment amounts) and return HTTP `422` with clear messages if invalid.

4. **Business Rules ([app/services/](file:///d:/Library_Management/backend/app/services))**
   - Services coordinate checks before/after DB operations (duplicate ISBN/barcode/email `409` checks, preventing deletion of books/members with active loans, computing pagination totals).

5. **Database Pool & Direct SQL ([app/core/database.py](file:///d:/Library_Management/backend/app/core/database.py) & [app/repositories/](file:///d:/Library_Management/backend/app/repositories))**
   - `get_connection_pool()` creates a reusable `MySQLConnectionPool` using `mysql-connector-python` (`autocommit=False`).
   - `get_db_connection(commit_on_exit=True)` opens a connection, commits on success, rolls back automatically if any exception occurs, and returns the connection to the pool.
   - All SQL queries use `%s` parameterized placeholders (never string-interpolated user input) and `SELECT ... FOR UPDATE` row locks during book issue, return, and fine payment transactions.

---

## 4. End-to-End Application Workflow

1. **Admin Sign In (`/login`)**
   - Unauthenticated users visiting any route are redirected to `/login` by [ProtectedRoute.jsx](file:///d:/Library_Management/Frontend/src/components/ProtectedRoute.jsx).
   - Submitting username & password calls `POST /api/auth/login`, verifies the `bcrypt` hash, and stores the JWT in an `HttpOnly` cookie.

2. **Dashboard (`/`)**
   - Loads live figures from `GET /api/reports/dashboard`: Total Books, Available Books, Issued Books, Total Members, Overdue Books, Total Fines Collected, 6-month Recharts circulation chart, Most Borrowed Books, and Recent Issues/Returns.
   - Top header shows the full current date, quick book search, and live Overdue Alerts bell.

3. **Book Management & Barcodes (`/books`, `/books/new`, `/books/:id`)**
   - Add books with ISBN, quantity, shelf location, and optional custom barcode (leaving barcode blank auto-generates `LIB-XXXXXX`).
   - Open any Book Details page to view and print its **Code128 barcode label** ([BarcodeDisplay.jsx](file:///d:/Library_Management/Frontend/src/components/BarcodeDisplay.jsx)).
   - Use **Scan Barcode** on `/books` to jump directly to a scanned book via `GET /api/books/lookup/{scan_code}`.

4. **Member Management (`/members`, `/members/new`, `/members/:id`)**
   - Register members with **Program Level** (`UG`, `PG`, `Faculty`, `Other`), **Department** (e.g., `Computer Science`, `Commerce`), contact info, and status (`active`, `inactive`, `suspended`).
   - Filter members by level, department, or status; open a member profile to view borrowing history and outstanding fines.

5. **Issue Book (`/issues/new`)**
   - Select **Program Level** (`UG` / `PG`) → select **Department** → select **Active Member** → select or **Scan Book Barcode** → set Issue Date and Return Due Date → **Confirm Book Issue**.
   - `POST /api/issues` verifies the member is `active`, checks `available_quantity > 0`, blocks duplicate active issues for the same book & member, inserts into `book_issues`, and decrements `books.available_quantity` in one MySQL transaction.

6. **Return Book & Automatic Fine Calculation (`/returns`)**
   - Search active loans or click **Scan Barcode** to scan the returned book's barcode/ISBN.
   - Select `actual_return_date` and preview the automatic fine (**₹5.00 per overdue day** if returned after `return_due_date`, or **₹0.00** if on time).
   - `POST /api/issues/{issue_id}/return` records `actual_return_date`, saves `fine_amount`, marks `status = 'returned'`, and restores `books.available_quantity`.

7. **Fine Management (`/fines`)**
   - View **Outstanding Fines**, **Paid Fines**, and append-only **Payment History**.
   - Click **Record Payment** to pay either a partial amount (`payment_status = 'partial'`) or the full balance (`payment_status = 'paid'`). Earlier payment rows are never overwritten.

8. **Reports & CSV Export (`/reports`)**
   - Switch between **All Books**, **Available Books**, **Issued Books**, **Overdue Books**, **Member Borrowing History**, and **Fine Collections**.
   - Filter by search query and From/To dates, then export any report to `.csv`.

9. **Settings & Logout (`/settings/change-password`)**
   - Update your admin password via `POST /api/auth/change-password` or click **Logout** (`POST /api/auth/logout`) to clear the HttpOnly cookie.

---

## 5. Verification & Troubleshooting Commands

### Run Automated Tests & Checks

```powershell
# Backend integration tests (runs against MySQL and cleans up test rows)
cd d:\Library_Management\backend
uv run pytest -v

# Frontend linter and production build
cd d:\Library_Management\Frontend
npm run lint
npm run build
```

### Common Troubleshooting

- **MySQL connection error on `/api/health`:** Confirm MySQL service is running on port `3306` and `MYSQL_USER` / `MYSQL_PASSWORD` in `backend/.env` match your local server.
- **Invalid credentials on `/login`:** Re-run `uv run python scripts/seed_admin.py` in `backend/` to ensure the admin row exists in `users`.
- **401 Unauthorized after backend restart with new secret:** Refresh the browser and sign in again so a fresh JWT cookie is issued with the current `JWT_SECRET_KEY`.
