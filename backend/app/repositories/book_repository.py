"""Direct parameterized SQL queries for the books table and barcode lookups."""

from typing import Optional

from app.core.database import get_db_connection


def list_books(
    search: Optional[str] = None,
    category: Optional[str] = None,
    availability: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> tuple[list[dict], int]:
    """Return paginated books and total matching row count with search and filters."""
    where_clauses: list[str] = []
    params: list[object] = []

    if search:
        like_pattern = f"%{search.strip()}%"
        where_clauses.append(
            "(b.title LIKE %s OR b.author LIKE %s OR b.isbn LIKE %s "
            "OR b.barcode LIKE %s OR b.category LIKE %s)"
        )
        params.extend([like_pattern, like_pattern, like_pattern, like_pattern, like_pattern])

    if category:
        where_clauses.append("b.category = %s")
        params.append(category.strip())

    if availability == "available":
        where_clauses.append("b.available_quantity > 0")
    elif availability == "unavailable":
        where_clauses.append("b.available_quantity = 0")

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    count_query = f"""
        SELECT COUNT(*) AS total_count
        FROM books b
        {where_sql}
    """

    offset = (page - 1) * page_size
    data_query = f"""
        SELECT
            b.book_id,
            b.isbn,
            b.barcode,
            b.title,
            b.author,
            b.category,
            b.publisher,
            b.published_year,
            b.total_quantity,
            b.available_quantity,
            b.shelf_location,
            b.description,
            b.created_at,
            b.updated_at,
            (
                SELECT COUNT(*)
                FROM book_issues bi
                WHERE bi.book_id = b.book_id AND bi.status = 'issued'
            ) AS active_issued_count
        FROM books b
        {where_sql}
        ORDER BY b.book_id DESC
        LIMIT %s OFFSET %s
    """

    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(count_query, tuple(params))
            total_count = int(cursor.fetchone()["total_count"])

            cursor.execute(data_query, tuple(params) + (page_size, offset))
            rows = cursor.fetchall()
            return rows, total_count
        finally:
            cursor.close()


def get_distinct_categories() -> list[str]:
    """Return sorted distinct book categories currently in the catalog."""
    query = """
        SELECT DISTINCT category
        FROM books
        ORDER BY category ASC
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query)
            return [row["category"] for row in cursor.fetchall()]
        finally:
            cursor.close()


def get_book_by_id(book_id: int) -> Optional[dict]:
    """Fetch a single book along with its barcode and active issued copy count."""
    query = """
        SELECT
            b.book_id,
            b.isbn,
            b.barcode,
            b.title,
            b.author,
            b.category,
            b.publisher,
            b.published_year,
            b.total_quantity,
            b.available_quantity,
            b.shelf_location,
            b.description,
            b.created_at,
            b.updated_at,
            (
                SELECT COUNT(*)
                FROM book_issues bi
                WHERE bi.book_id = b.book_id AND bi.status = 'issued'
            ) AS active_issued_count
        FROM books b
        WHERE b.book_id = %s
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (book_id,))
            return cursor.fetchone()
        finally:
            cursor.close()


def get_book_by_isbn(isbn: str) -> Optional[dict]:
    """Fetch a book by normalized ISBN (ignoring hyphens/spaces) to prevent duplicates."""
    query = """
        SELECT book_id, isbn, barcode, title
        FROM books
        WHERE REPLACE(REPLACE(UPPER(isbn), '-', ''), ' ', '') = REPLACE(REPLACE(UPPER(%s), '-', ''), ' ', '')
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (isbn,))
            return cursor.fetchone()
        finally:
            cursor.close()


def get_book_by_barcode(barcode: str) -> Optional[dict]:
    """Fetch a book by exact case-insensitive barcode to enforce uniqueness."""
    query = """
        SELECT book_id, isbn, barcode, title
        FROM books
        WHERE UPPER(barcode) = UPPER(%s)
        LIMIT 1
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (barcode.strip(),))
            return cursor.fetchone()
        finally:
            cursor.close()


def lookup_book_by_scan_code(scan_code: str) -> Optional[dict]:
    """
    Resolve a scanned barcode string against either the library's custom barcode
    (e.g., LIB-000001) or the book's ISBN-10/ISBN-13 barcode.
    """
    query = """
        SELECT
            b.book_id,
            b.isbn,
            b.barcode,
            b.title,
            b.author,
            b.category,
            b.publisher,
            b.published_year,
            b.total_quantity,
            b.available_quantity,
            b.shelf_location,
            b.description,
            b.created_at,
            b.updated_at,
            (
                SELECT COUNT(*)
                FROM book_issues bi
                WHERE bi.book_id = b.book_id AND bi.status = 'issued'
            ) AS active_issued_count
        FROM books b
        WHERE UPPER(b.barcode) = UPPER(%s)
           OR REPLACE(REPLACE(UPPER(b.isbn), '-', ''), ' ', '') = REPLACE(REPLACE(UPPER(%s), '-', ''), ' ', '')
        LIMIT 1
    """
    normalized = scan_code.strip()
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (normalized, normalized))
            return cursor.fetchone()
        finally:
            cursor.close()


def create_book(book_data: dict) -> int:
    """
    Insert a new book into the catalog and auto-generate a LIB-XXXXXX barcode
    inside the same transaction if no custom barcode was provided.
    """
    insert_query = """
        INSERT INTO books (
            isbn,
            barcode,
            title,
            author,
            category,
            publisher,
            published_year,
            total_quantity,
            available_quantity,
            shelf_location,
            description
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
    """
    params = (
        book_data["isbn"],
        book_data.get("barcode"),
        book_data["title"],
        book_data["author"],
        book_data["category"],
        book_data.get("publisher"),
        book_data.get("published_year"),
        book_data["total_quantity"],
        book_data["available_quantity"],
        book_data.get("shelf_location"),
        book_data.get("description"),
    )
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(insert_query, params)
            book_id = cursor.lastrowid
            if not book_data.get("barcode"):
                auto_barcode = f"LIB-{book_id:06d}"
                cursor.execute(
                    "UPDATE books SET barcode = %s WHERE book_id = %s",
                    (auto_barcode, book_id),
                )
            return book_id
        finally:
            cursor.close()


def update_book(book_id: int, book_data: dict) -> bool:
    """Update an existing book record by book_id, defaulting blank barcode to LIB-XXXXXX."""
    effective_barcode = book_data.get("barcode") or f"LIB-{book_id:06d}"
    query = """
        UPDATE books
        SET
            isbn = %s,
            barcode = %s,
            title = %s,
            author = %s,
            category = %s,
            publisher = %s,
            published_year = %s,
            total_quantity = %s,
            available_quantity = %s,
            shelf_location = %s,
            description = %s
        WHERE book_id = %s
    """
    params = (
        book_data["isbn"],
        effective_barcode,
        book_data["title"],
        book_data["author"],
        book_data["category"],
        book_data.get("publisher"),
        book_data.get("published_year"),
        book_data["total_quantity"],
        book_data["available_quantity"],
        book_data.get("shelf_location"),
        book_data.get("description"),
        book_id,
    )
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(query, params)
            return cursor.rowcount > 0
        finally:
            cursor.close()


def count_active_issues_for_book(book_id: int) -> int:
    """Count currently issued (unreturned) records for a book."""
    query = """
        SELECT COUNT(*) AS active_count
        FROM book_issues
        WHERE book_id = %s AND status = 'issued'
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (book_id,))
            return int(cursor.fetchone()["active_count"])
        finally:
            cursor.close()


def count_total_issues_for_book(book_id: int) -> int:
    """Count all issue records (active or returned) referencing a book."""
    query = """
        SELECT COUNT(*) AS total_count
        FROM book_issues
        WHERE book_id = %s
    """
    with get_db_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        try:
            cursor.execute(query, (book_id,))
            return int(cursor.fetchone()["total_count"])
        finally:
            cursor.close()


def delete_book(book_id: int) -> bool:
    """Delete a book record by book_id."""
    query = "DELETE FROM books WHERE book_id = %s"
    with get_db_connection(commit_on_exit=True) as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(query, (book_id,))
            return cursor.rowcount > 0
        finally:
            cursor.close()
