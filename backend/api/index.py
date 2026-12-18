"""Vercel Serverless ASGI entry point exposing the FastAPI application."""

from pathlib import Path
import sys

# Ensure the backend root directory is importable in Vercel's serverless runtime
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import app  # noqa: E402,F401
