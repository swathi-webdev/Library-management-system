"""FastAPI application entry point."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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

# Mount modular domain routers
app.include_router(auth.router)
app.include_router(books.router)
app.include_router(members.router)
app.include_router(issues.router)
app.include_router(fines.router)
app.include_router(reports.router)
app.include_router(masters.router)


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
