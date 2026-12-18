"""Direct SQL queries for the users table."""

from typing import Optional

from app.core.database import get_db_connection


def get_user_by_username(username: str) -> Optional[dict]:
    """Fetch a single user record by username, including password_hash for verification."""
    # Parameterized query prevents SQL injection during login
    query = """
        SELECT
            user_id,
            username,
            full_name,
            email,
            password_hash,
            role,
            member_id,
            is_active,
            created_at
        FROM users
        WHERE username = %s
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (username,))
            row = cursor.fetchone()
            if row is not None:
                # Convert MySQL TINYINT(1) flag into a Python bool
                row["is_active"] = bool(row["is_active"])
            return row
        finally:
            cursor.close()


def get_user_by_id(user_id: int) -> Optional[dict]:
    """Fetch a single user record by primary key."""
    query = """
        SELECT
            user_id,
            username,
            full_name,
            email,
            password_hash,
            role,
            member_id,
            is_active,
            created_at
        FROM users
        WHERE user_id = %s
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (user_id,))
            row = cursor.fetchone()
            if row is not None:
                row["is_active"] = bool(row["is_active"])
            return row
        finally:
            cursor.close()


def upsert_admin_user(
    username: str,
    full_name: str,
    email: Optional[str],
    password_hash: str,
) -> int:
    """Insert the initial admin user or update credentials if the username already exists."""
    # Check whether an account with this username already exists so re-seeding is idempotent
    existing = get_user_by_username(username)
    if existing:
        query = """
            UPDATE users
            SET full_name = %s,
                email = %s,
                password_hash = %s,
                role = 'admin',
                is_active = 1
            WHERE user_id = %s
        """
        with get_db_connection(commit_on_exit=True) as connection:
            cursor = connection.cursor()
            try:
                cursor.execute(query, (full_name, email, password_hash, existing["user_id"]))
                return existing["user_id"]
            finally:
                cursor.close()

    # Otherwise insert a fresh admin record with a bcrypt password hash
    insert_query = """
        INSERT INTO users (username, full_name, email, password_hash, role, is_active)
        VALUES (%s, %s, %s, %s, 'admin', 1)
    """
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(insert_query, (username, full_name, email, password_hash))
            return cursor.lastrowid
        finally:
            cursor.close()


def get_user_by_email(email: str) -> Optional[dict]:
    """Fetch a user by email address (case-insensitive) to prevent duplicates."""
    query = """
        SELECT user_id, username, email
        FROM users
        WHERE LOWER(email) = LOWER(%s)
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (email.strip(),))
            return cursor.fetchone()
        finally:
            cursor.close()


def list_admin_users() -> list[dict]:
    """List administrator accounts without exposing password hashes."""
    query = """
        SELECT user_id, username, full_name, email, role, member_id, is_active, created_at
        FROM users
        WHERE role = 'admin'
        ORDER BY user_id ASC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query)
            rows = cursor.fetchall()
            for row in rows:
                row["is_active"] = bool(row["is_active"])
            return rows
        finally:
            cursor.close()


def create_admin_user(
    username: str,
    full_name: str,
    email: Optional[str],
    password_hash: str,
) -> int:
    """Insert a new admin user account with a bcrypt-hashed password."""
    insert_query = """
        INSERT INTO users (username, full_name, email, password_hash, role, is_active)
        VALUES (%s, %s, %s, %s, 'admin', 1)
    """
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(insert_query, (username, full_name, email, password_hash))
            return cursor.lastrowid
        finally:
            cursor.close()
