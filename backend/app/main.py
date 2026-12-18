"""FastAPI application entry point."""

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from mysql.connector import Error as MySQLError

from app.core.config import get_settings
from app.core.database import check_database_health
from app.routers import auth, books, fines, issues, masters, members, reports

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Library Management System REST API",
)

# Allow cookie-based requests from configured Vite/frontend origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(MySQLError)
async def mysql_exception_handler(request: Request, exc: MySQLError) -> JSONResponse:
    """Return structured 503 JSON when MySQL cannot be reached or rejects credentials."""
    hint = (
        f"Database connection error ({exc}). "
        "Verify MySQL is running and MYSQL_USER, MYSQL_PASSWORD, and MYSQL_DATABASE in backend/.env are correct."
        if settings.app_env.lower() != "production"
        else "Database service is temporarily unavailable. Please try again shortly."
    )
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": hint},
    )

# Mount modular domain routers
app.include_router(auth.router)
app.include_router(books.router)
app.include_router(members.router)
app.include_router(issues.router)
app.include_router(fines.router)
app.include_router(reports.router)
app.include_router(masters.router)


@app.get("/", tags=["System"])
def root_status() -> dict:
    """Return a clean landing payload at '/' so health and docs endpoints are easy to discover."""
    return {
        "status": "running",
        "app_name": settings.app_name,
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", tags=["System"])
def health_check() -> dict:
    """Return API status and live MySQL connection health."""
    db_status = check_database_health()
    return {
        "status": "ok" if db_status["connected"] else "degraded",
        "app_name": settings.app_name,
        "environment": settings.app_env,
        "database": db_status,
    }
