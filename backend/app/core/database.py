"""MySQL connection pool and transaction helpers using mysql-connector-python."""

from contextlib import contextmanager
from typing import Generator, Optional

import mysql.connector
from mysql.connector import Error as MySQLError
from mysql.connector.connection import MySQLConnection
from mysql.connector.pooling import MySQLConnectionPool

from app.core.config import get_settings

_connection_pool: Optional[MySQLConnectionPool] = None


def get_connection_pool() -> MySQLConnectionPool:
    """Initialize and return the shared MySQL connection pool."""
    global _connection_pool
    if _connection_pool is None:
        settings = get_settings()
        pool_kwargs = {
            "pool_name": "library_mysql_pool",
            "pool_size": settings.mysql_pool_size,
            "host": settings.mysql_host,
            "port": settings.mysql_port,
            "user": settings.mysql_user,
            "password": settings.mysql_password,
            "database": settings.mysql_database,
            "autocommit": False,
        }
        if settings.mysql_ssl_required:
            pool_kwargs["ssl_disabled"] = False
        _connection_pool = MySQLConnectionPool(**pool_kwargs)
    return _connection_pool


@contextmanager
def get_db_connection(commit_on_exit: bool = False) -> Generator[MySQLConnection, None, None]:
    """Yield a pooled MySQL connection with optional transaction commit/rollback."""
    pool = get_connection_pool()
    connection = pool.get_connection()
    try:
        # Recover gracefully if a serverless/cloud MySQL socket closed while idle
        if not connection.is_connected():
            connection.reconnect(attempts=2, delay=0)
        yield connection
        # Persist mutations only when the caller requested an explicit commit
        if commit_on_exit:
            connection.commit()
    except Exception:
        # Roll back partial SQL changes on any error so inventory/ledgers stay consistent
        connection.rollback()
        raise
    finally:
        # Always return the connection back to the pool
        connection.close()


def check_database_health() -> dict:
    """Verify MySQL connectivity and report database status and table count."""
    settings = get_settings()
    try:
        with get_db_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            try:
                cursor.execute("SELECT DATABASE() AS active_database, VERSION() AS mysql_version")
                server_info = cursor.fetchone()

                cursor.execute(
                    """
                    SELECT COUNT(*) AS table_count
                    FROM information_schema.tables
                    WHERE table_schema = %s
                    """,
                    (settings.mysql_database,),
                )
                table_info = cursor.fetchone()
            finally:
                cursor.close()

        return {
            "connected": True,
            "database": server_info["active_database"],
            "mysql_version": server_info["mysql_version"],
            "table_count": table_info["table_count"],
        }
    except MySQLError as exc:
        return {
            "connected": False,
            "database": settings.mysql_database,
            "error": str(exc),
        }
