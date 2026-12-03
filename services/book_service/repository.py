"""
Repository Pattern + Builder Pattern (BookQueryBuilder) for Book Catalog Service.
Database-per-Service: data/books.db
"""

from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from shared.database import SQLiteConnectionManager
from services.book_service.seed import SEED_BOOKS


class BookQueryBuilder:
    """
    Builder Pattern:
    Constructs parameterized SQL queries cleanly and fluently for dynamic book filtering & sorting.
    """

    ALLOWED_SORTS = {
        "newest": "id DESC",
        "price_asc": "price ASC",
        "price_desc": "price DESC",
        "rating_desc": "rating DESC, id DESC",
        "title_asc": "title ASC",
    }

    def __init__(self) -> None:
        self._conditions: List[str] = []
        self._params: List[Any] = []
        self._order_by: str = "id ASC"

    def with_search(self, keyword: Optional[str]) -> "BookQueryBuilder":
        if keyword and keyword.strip():
            like = f"%{keyword.strip().lower()}%"
            self._conditions.append("(lower(title) LIKE ? OR lower(author) LIKE ? OR lower(description) LIKE ?)")
            self._params.extend([like, like, like])
        return self

    def with_category(self, category: Optional[str]) -> "BookQueryBuilder":
        if category and category.strip() and category.strip().lower() != "all":
            self._conditions.append("lower(category) = lower(?)")
            self._params.append(category.strip())
        return self

    def with_price_range(self, min_price: Optional[float], max_price: Optional[float]) -> "BookQueryBuilder":
        if min_price is not None:
            self._conditions.append("price >= ?")
            self._params.append(min_price)
        if max_price is not None:
            self._conditions.append("price <= ?")
            self._params.append(max_price)
        return self

    def only_in_stock(self, in_stock: bool) -> "BookQueryBuilder":
        if in_stock:
            self._conditions.append("stock > 0")
        return self

    def sort_by(self, sort: Optional[str]) -> "BookQueryBuilder":
        if sort and sort in self.ALLOWED_SORTS:
            self._order_by = self.ALLOWED_SORTS[sort]
        return self

    def build(self) -> Tuple[str, List[Any]]:
        sql = "SELECT * FROM books"
        if self._conditions:
            sql += " WHERE " + " AND ".join(self._conditions)
        sql += f" ORDER BY {self._order_by}"
        return sql, self._params


class IBookRepository(ABC):
    @abstractmethod
    def query(
        self,
        search: Optional[str] = None,
        category: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        in_stock: bool = False,
        sort: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def get_by_id(self, book_id: int) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def create(self, data: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def update(self, book_id: int, data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def delete(self, book_id: int) -> bool:
        raise NotImplementedError

    @abstractmethod
    def reserve_stock(self, items: List[Dict[str, int]]) -> Tuple[bool, str, List[Dict[str, Any]]]:
        raise NotImplementedError

    @abstractmethod
    def release_stock(self, items: List[Dict[str, int]]) -> None:
        raise NotImplementedError


class SQLiteBookRepository(IBookRepository):
    def __init__(self, db_path: str):
        self._db = SQLiteConnectionManager(db_path)
        self._init_schema()
        self._seed_if_empty()

    def _init_schema(self) -> None:
        with self._db.connection() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS books (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    author TEXT NOT NULL,
                    category TEXT NOT NULL,
                    price REAL NOT NULL,
                    stock INTEGER NOT NULL DEFAULT 0,
                    description TEXT NOT NULL DEFAULT '',
                    isbn TEXT NOT NULL DEFAULT '',
                    rating REAL NOT NULL DEFAULT 4.5,
                    cover_color TEXT NOT NULL DEFAULT '#2563eb',
                    published_year INTEGER NOT NULL DEFAULT 2024,
                    created_at TEXT NOT NULL
                )
                """
            )

    def _seed_if_empty(self) -> None:
        with self._db.connection() as conn:
            count = conn.execute("SELECT COUNT(*) FROM books").fetchone()[0]
            if count == 0:
                now = datetime.now(timezone.utc).isoformat()
                for b in SEED_BOOKS:
                    conn.execute(
                        """
                        INSERT INTO books (title, author, category, price, stock, description, isbn, rating, cover_color, published_year, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            b["title"],
                            b["author"],
                            b["category"],
                            b["price"],
                            b["stock"],
                            b["description"],
                            b["isbn"],
                            b["rating"],
                            b["cover_color"],
                            b["published_year"],
                            now,
                        ),
                    )

    def query(
        self,
        search: Optional[str] = None,
        category: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        in_stock: bool = False,
        sort: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        sql, params = (
            BookQueryBuilder()
            .with_search(search)
            .with_category(category)
            .with_price_range(min_price, max_price)
            .only_in_stock(in_stock)
            .sort_by(sort)
            .build()
        )
        with self._db.connection() as conn:
            rows = conn.execute(sql, params).fetchall()
            return [dict(r) for r in rows]

    def get_categories(self) -> List[str]:
        with self._db.connection() as conn:
            rows = conn.execute("SELECT DISTINCT category FROM books ORDER BY category ASC").fetchall()
            return [r["category"] for r in rows]

    def get_by_id(self, book_id: int) -> Optional[Dict[str, Any]]:
        with self._db.connection() as conn:
            row = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
            return dict(row) if row else None

    def create(self, data: Dict[str, Any]) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._db.connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO books (title, author, category, price, stock, description, isbn, rating, cover_color, published_year, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    data["title"],
                    data["author"],
                    data["category"],
                    data["price"],
                    data["stock"],
                    data.get("description", ""),
                    data.get("isbn", ""),
                    data.get("rating", 4.5),
                    data.get("cover_color", "#2563eb"),
                    data.get("published_year", 2024),
                    now,
                ),
            )
            new_id = cur.lastrowid
        return self.get_by_id(new_id)  # type: ignore

    def update(self, book_id: int, data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        allowed = {"title", "author", "category", "price", "stock", "description", "rating"}
        updates = {k: v for k, v in data.items() if k in allowed and v is not None}
        if not updates:
            return self.get_by_id(book_id)
        set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
        params = list(updates.values()) + [book_id]
        with self._db.connection() as conn:
            cur = conn.execute(f"UPDATE books SET {set_clause} WHERE id = ?", params)
            if cur.rowcount == 0:
                return None
        return self.get_by_id(book_id)

    def delete(self, book_id: int) -> bool:
        with self._db.connection() as conn:
            cur = conn.execute("DELETE FROM books WHERE id = ?", (book_id,))
            return cur.rowcount > 0

    def reserve_stock(self, items: List[Dict[str, int]]) -> Tuple[bool, str, List[Dict[str, Any]]]:
        """Atomic stock reservation across all items in an order (Saga Step 1)."""
        reserved_books: List[Dict[str, Any]] = []
        with self._db.connection() as conn:
            for item in items:
                row = conn.execute("SELECT * FROM books WHERE id = ?", (item["book_id"],)).fetchone()
                if not row:
                    return False, f"Không tìm thấy sách ID={item['book_id']}", []
                if row["stock"] < item["quantity"]:
                    return False, f"Sách '{row['title']}' chỉ còn {row['stock']} cuốn (yêu cầu {item['quantity']})", []
                reserved_books.append(dict(row))
            for item in items:
                conn.execute(
                    "UPDATE books SET stock = stock - ? WHERE id = ?",
                    (item["quantity"], item["book_id"]),
                )
        return True, "Đã giữ tồn kho thành công.", reserved_books

    def release_stock(self, items: List[Dict[str, int]]) -> None:
        """Compensating transaction: restores reserved inventory if payment/checkout fails."""
        with self._db.connection() as conn:
            for item in items:
                conn.execute(
                    "UPDATE books SET stock = stock + ? WHERE id = ?",
                    (item["quantity"], item["book_id"]),
                )
