"""
Repository Pattern for Auth Service (Database-per-Service: data/auth.db).
Separates domain logic from SQLite persistence details.
"""

from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from shared.database import SQLiteConnectionManager
from shared.security import hash_password


class IUserRepository(ABC):
    @abstractmethod
    def get_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def get_by_id(self, user_id: int) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def create(self, email: str, password_hash: str, full_name: str, phone: str, role: str = "customer", tier: str = "STANDARD") -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def update_profile(self, user_id: int, full_name: str, phone: str, address: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def update_password(self, user_id: int, password_hash: str) -> bool:
        raise NotImplementedError

    @abstractmethod
    def list_all(self) -> List[Dict[str, Any]]:
        raise NotImplementedError


class SQLiteUserRepository(IUserRepository):
    def __init__(self, db_path: str):
        self._db = SQLiteConnectionManager(db_path)
        self._init_schema()
        self._seed_default_users()

    def _init_schema(self) -> None:
        with self._db.connection() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT UNIQUE NOT NULL,
                    password_hash TEXT NOT NULL,
                    full_name TEXT NOT NULL,
                    phone TEXT NOT NULL DEFAULT '0901234567',
                    address TEXT NOT NULL DEFAULT '123 Nguyễn Huệ, Quận 1, TP.HCM',
                    role TEXT NOT NULL DEFAULT 'customer',
                    tier TEXT NOT NULL DEFAULT 'STANDARD',
                    created_at TEXT NOT NULL
                )
                """
            )
            # Safe migration for existing auth.db without address column
            cols = [row["name"] for row in conn.execute("PRAGMA table_info(users)").fetchall()]
            if "address" not in cols:
                conn.execute(
                    "ALTER TABLE users ADD COLUMN address TEXT NOT NULL DEFAULT '123 Nguyễn Huệ, Quận 1, TP.HCM'"
                )

    def _seed_default_users(self) -> None:
        defaults = [
            ("admin@bookverse.vn", "admin123", "Quản trị viên BookVerse", "0909000001", "admin", "VIP"),
            ("khachhang@bookverse.vn", "123456", "Nguyễn Minh Anh", "0909123456", "customer", "VIP"),
        ]
        for email, pwd, name, phone, role, tier in defaults:
            if not self.get_by_email(email):
                self.create(
                    email=email,
                    password_hash=hash_password(pwd),
                    full_name=name,
                    phone=phone,
                    role=role,
                    tier=tier,
                )

    def get_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        with self._db.connection() as conn:
            row = conn.execute("SELECT * FROM users WHERE lower(email) = lower(?)", (email,)).fetchone()
            return dict(row) if row else None

    def get_by_id(self, user_id: int) -> Optional[Dict[str, Any]]:
        with self._db.connection() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return dict(row) if row else None

    def create(
        self,
        email: str,
        password_hash: str,
        full_name: str,
        phone: str,
        role: str = "customer",
        tier: str = "STANDARD",
    ) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._db.connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO users (email, password_hash, full_name, phone, role, tier, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (email.strip().lower(), password_hash, full_name.strip(), phone, role, tier, now),
            )
            user_id = cur.lastrowid
        return self.get_by_id(user_id)  # type: ignore

    def update_profile(self, user_id: int, full_name: str, phone: str, address: str) -> Optional[Dict[str, Any]]:
        with self._db.connection() as conn:
            cur = conn.execute(
                "UPDATE users SET full_name = ?, phone = ?, address = ? WHERE id = ?",
                (full_name.strip(), phone.strip(), address.strip(), user_id),
            )
            if cur.rowcount == 0:
                return None
        return self.get_by_id(user_id)

    def update_password(self, user_id: int, password_hash: str) -> bool:
        with self._db.connection() as conn:
            cur = conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (password_hash, user_id))
            return cur.rowcount > 0

    def list_all(self) -> List[Dict[str, Any]]:
        with self._db.connection() as conn:
            rows = conn.execute(
                "SELECT id, email, full_name, phone, address, role, tier, created_at FROM users ORDER BY id ASC"
            ).fetchall()
            return [dict(r) for r in rows]
