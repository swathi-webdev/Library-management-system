# Library Management System

A full-stack Library Management System built for small college and public libraries using **React (Vite + Tailwind CSS)**, **Python (FastAPI + Pydantic + uv)**, and **MySQL** (direct parameterized SQL queries without SQLAlchemy or Alembic).

> For a step-by-step startup guide, backend request lifecycle, and end-to-end daily workflow, see [STARTUP_AND_WORKFLOW_GUIDE.md](file:///d:/Library_Management/STARTUP_AND_WORKFLOW_GUIDE.md). For deep code & API reference, see [PROJECT_DOCUMENTATION.md](file:///d:/Library_Management/PROJECT_DOCUMENTATION.md).

## Tech Stack

- **Frontend:** React 19, Vite, JavaScript, Tailwind CSS v4, React Router DOM, Axios, Recharts, Lucide React
- **Backend:** Python 3.12+, FastAPI, Pydantic, `uv`, `mysql-connector-python`, PyJWT, `bcrypt`
- **Database:** MySQL 8.0+ / MariaDB 10.11+ (`database.sql`, `seed.sql`)

## Project Structure

```text
backend/
  app/
    core/         # config, database connection pool, bcrypt & JWT security
    schemas/      # Pydantic request/response models
    repositories/ # Direct parameterized SQL queries & transactions
    services/     # Business rules
    routers/      # FastAPI endpoints
    main.py       # FastAPI application entry point
  scripts/
    init_db.py    # Initializes database schema and sample books/members
    seed_admin.py # Securely hashes and seeds the initial admin user
  sql/
    database.sql  # Database and table definitions
    seed.sql      # Sample books and members (no plain-text passwords)
  tests/          # Pytest integration suite
Frontend/
  src/
    components/   # Sidebar, Navbar, ConfirmDialog, Pagination, Forms, Charts
    context/      # AuthContext (HttpOnly cookie session)
    hooks/        # useAuth
    layouts/      # DashboardLayout
    pages/        # Login, Dashboard, Books, Members, Issues, Returns, Fines, Reports, Settings
    routes/       # AppRoutes & ProtectedRoute
    services/     # Axios API clients
    utils/        # Currency & date formatters
```

## Setup Instructions

### 1. Configure Backend Environment

```powershell
cd backend
uv sync
Copy-Item .env.example .env
```

Edit `backend/.env` and set your MySQL credentials, a strong `JWT_SECRET_KEY`, and `INITIAL_ADMIN_PASSWORD`.

### 2. Initialize Database & Seed Admin

```powershell
cd backend
uv run python scripts/init_db.py
uv run python scripts/seed_admin.py
```

### 3. Install Frontend Dependencies

```powershell
cd Frontend
npm install
```

## Running the Application

**Backend (Terminal 1):**
```powershell
cd backend
uv run uvicorn app.main:app --reload --port 8000
```

**Frontend (Terminal 2):**
```powershell
cd Frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

## Interactive REST API & Postman Testing Links

Once the backend server is running (`uv run uvicorn app.main:app --reload --port 8000`), you can test every REST API endpoint via **Postman**, **Swagger UI**, or **ReDoc**:

### 1. Test in Postman (Recommended)
- **Postman Collection Auto-Import URL:** `http://localhost:8000/openapi.json`
  *(In Postman: click **Import** -> paste `http://localhost:8000/openapi.json` to load every REST endpoint automatically.)*
- **API Base URL:** `http://localhost:8000`
- **Postman Authentication Steps:**
  1. Send `GET http://localhost:8000/api/health` to confirm FastAPI and MySQL are connected.
  2. Send `POST http://localhost:8000/api/auth/login` with raw JSON body:
     ```json
     {
       "username": "admin",
       "password": "<your INITIAL_ADMIN_PASSWORD from backend/.env>"
     }
     ```
  3. Postman's built-in **Cookie Jar** automatically stores the `HttpOnly` `access_token` cookie and sends it on all subsequent requests to `http://localhost:8000`.

| Module | Method | Postman Endpoint URL |
| --- | --- | --- |
| **System** | `GET` | `http://localhost:8000/api/health` |
| **Auth** | `POST` | `http://localhost:8000/api/auth/login` |
| **Auth** | `GET` | `http://localhost:8000/api/auth/me` |
| **Auth** | `POST` | `http://localhost:8000/api/auth/change-password` |
| **Auth** | `POST` | `http://localhost:8000/api/auth/logout` |
| **Books** | `GET` / `POST` | `http://localhost:8000/api/books` |
| **Books** | `GET` / `PUT` / `DELETE` | `http://localhost:8000/api/books/{book_id}` |
| **Barcode / QR** | `GET` | `http://localhost:8000/api/books/lookup?code=LIB-000001` |
| **Members** | `GET` / `POST` | `http://localhost:8000/api/members` |
| **Members** | `GET` / `PUT` / `DELETE` | `http://localhost:8000/api/members/{member_id}` |
| **Issues** | `GET` / `POST` | `http://localhost:8000/api/issues` |
| **Returns** | `POST` | `http://localhost:8000/api/issues/{issue_id}/return` |
| **Overdue** | `GET` | `http://localhost:8000/api/issues/overdue` |
| **Fines** | `GET` | `http://localhost:8000/api/fines` |
| **Fine Payments** | `GET` / `POST` | `http://localhost:8000/api/fines/payments` |
| **Masters** | `GET` / `POST` | `http://localhost:8000/api/masters/departments` |
| **Masters** | `GET` / `POST` | `http://localhost:8000/api/masters/designations` |
| **Masters** | `GET` / `POST` | `http://localhost:8000/api/masters/categories` |
| **Reports** | `GET` | `http://localhost:8000/api/reports/dashboard` |
| **Reports** | `GET` | `http://localhost:8000/api/reports/books`, `/issued-books`, `/overdue-books`, `/member-history`, `/fine-collections` |

### 2. Browser API Docs
- **Swagger UI (Interactive Tester):** [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc API Reference:** [http://localhost:8000/redoc](http://localhost:8000/redoc)
- **OpenAPI JSON Schema:** [http://localhost:8000/openapi.json](http://localhost:8000/openapi.json)

## Running Tests & Quality Checks

> See [backend/tests/README.md](file:///d:/Library_Management/backend/tests/README.md) for a full explanation of how the automated REST API test suite and fixtures work.

**Backend integration tests (`pytest`):**
```powershell
cd backend
uv run pytest -v
```

**Frontend lint and production build:**
```powershell
cd Frontend
npm run lint
npm run build
```
