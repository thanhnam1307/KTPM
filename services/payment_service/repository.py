"""
Repository Pattern for Payment Service (Database-per-Service: data/payments.db).
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from shared.database import SQLiteConnectionManager


class SQLitePaymentRepository:
    def __init__(self, db_path: str):
        self._db = SQLiteConnectionManager(db_path)
        self._init_schema()

    def _init_schema(self) -> None:
        with self._db.connection() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS payments (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    amount REAL NOT NULL,
                    fee REAL NOT NULL DEFAULT 0,
                    method TEXT NOT NULL,
                    provider TEXT NOT NULL,
                    transaction_ref TEXT NOT NULL,
                    status TEXT NOT NULL,
                    message TEXT NOT NULL,
                    pattern_info TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )

    def create(self, data: Dict[str, Any]) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._db.connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO payments (order_id, user_id, amount, fee, method, provider, transaction_ref, status, message, pattern_info, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    data["order_id"],
                    data["user_id"],
                    data["amount"],
                    data["fee"],
                    data["method"],
                    data["provider"],
                    data["transaction_ref"],
                    data["status"],
                    data["message"],
                    data["pattern_info"],
                    now,
                ),
            )
            payment_id = cur.lastrowid
        return self.get_by_id(payment_id)  # type: ignore

    def get_by_id(self, payment_id: int) -> Optional[Dict[str, Any]]:
        with self._db.connection() as conn:
            row = conn.execute("SELECT * FROM payments WHERE id = ?", (payment_id,)).fetchone()
            return dict(row) if row else None

    def get_by_order(self, order_id: int) -> List[Dict[str, Any]]:
        with self._db.connection() as conn:
            rows = conn.execute("SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC", (order_id,)).fetchall()
            return [dict(r) for r in rows]

    def list_all(self, user_id: Optional[int] = None) -> List[Dict[str, Any]]:
        with self._db.connection() as conn:
            if user_id is not None:
                rows = conn.execute("SELECT * FROM payments WHERE user_id = ? ORDER BY id DESC", (user_id,)).fetchall()
            else:
                rows = conn.execute("SELECT * FROM payments ORDER BY id DESC").fetchall()
            return [dict(r) for r in rows]

    def mark_refunded(self, order_id: int, reason: str) -> Optional[Dict[str, Any]]:
        with self._db.connection() as conn:
            row = conn.execute(
                "SELECT * FROM payments WHERE order_id = ? AND status = 'SUCCESS' ORDER BY id DESC LIMIT 1",
                (order_id,),
            ).fetchone()
            if not row:
                return None
            conn.execute(
                "UPDATE payments SET status = 'REFUNDED', message = ? WHERE id = ?",
                (f"Đã hoàn tiền: {reason}", row["id"]),
            )
            updated = conn.execute("SELECT * FROM payments WHERE id = ?", (row["id"],)).fetchone()
            return dict(updated) if updated else None
