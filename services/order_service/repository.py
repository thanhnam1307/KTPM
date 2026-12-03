"""
Repository Pattern for Order Service (Database-per-Service: data/orders.db).
"""

import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from shared.database import SQLiteConnectionManager
from services.order_service.states import OrderStateFactory


class SQLiteOrderRepository:
    def __init__(self, db_path: str):
        self._db = SQLiteConnectionManager(db_path)
        self._init_schema()

    def _init_schema(self) -> None:
        with self._db.connection() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS orders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    customer_name TEXT NOT NULL,
                    customer_email TEXT NOT NULL,
                    customer_phone TEXT NOT NULL,
                    shipping_address TEXT NOT NULL,
                    payment_method TEXT NOT NULL,
                    items_json TEXT NOT NULL,
                    subtotal REAL NOT NULL,
                    discount_code TEXT NOT NULL DEFAULT '',
                    discount_amount REAL NOT NULL DEFAULT 0,
                    discount_strategy TEXT NOT NULL DEFAULT 'NoDiscountStrategy',
                    shipping_fee REAL NOT NULL DEFAULT 0,
                    total_amount REAL NOT NULL,
                    status TEXT NOT NULL DEFAULT 'PENDING',
                    payment_ref TEXT NOT NULL DEFAULT '',
                    saga_trace_json TEXT NOT NULL DEFAULT '[]',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )

    def _deserialize(self, row: Any) -> Dict[str, Any]:
        data = dict(row)
        data["items"] = json.loads(data.pop("items_json"))
        data["saga_trace"] = json.loads(data.pop("saga_trace_json"))
        state = OrderStateFactory.from_status(data["status"])
        data["allowed_next_states"] = state.allowed_transitions()
        return data

    def create(self, order_data: Dict[str, Any]) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._db.connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO orders (
                    user_id, customer_name, customer_email, customer_phone, shipping_address,
                    payment_method, items_json, subtotal, discount_code, discount_amount,
                    discount_strategy, shipping_fee, total_amount, status, payment_ref,
                    saga_trace_json, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    order_data["user_id"],
                    order_data["customer_name"],
                    order_data["customer_email"],
                    order_data["customer_phone"],
                    order_data["shipping_address"],
                    order_data["payment_method"],
                    json.dumps(order_data["items"], ensure_ascii=False),
                    order_data["subtotal"],
                    order_data["discount_code"],
                    order_data["discount_amount"],
                    order_data["discount_strategy"],
                    order_data["shipping_fee"],
                    order_data["total_amount"],
                    order_data["status"],
                    order_data.get("payment_ref", ""),
                    json.dumps(order_data.get("saga_trace", []), ensure_ascii=False),
                    now,
                    now,
                ),
            )
            order_id = cur.lastrowid
        return self.get_by_id(order_id)  # type: ignore

    def get_by_id(self, order_id: int) -> Optional[Dict[str, Any]]:
        with self._db.connection() as conn:
            row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
            return self._deserialize(row) if row else None

    def list_orders(self, user_id: Optional[int] = None) -> List[Dict[str, Any]]:
        with self._db.connection() as conn:
            if user_id is not None:
                rows = conn.execute("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC", (user_id,)).fetchall()
            else:
                rows = conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall()
            return [self._deserialize(r) for r in rows]

    def update_status(
        self,
        order_id: int,
        new_status: str,
        payment_ref: Optional[str] = None,
        saga_trace: Optional[List[Dict[str, Any]]] = None,
    ) -> Optional[Dict[str, Any]]:
        now = datetime.now(timezone.utc).isoformat()
        with self._db.connection() as conn:
            existing = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
            if not existing:
                return None
            final_ref = payment_ref if payment_ref is not None else existing["payment_ref"]
            final_trace = (
                json.dumps(saga_trace, ensure_ascii=False)
                if saga_trace is not None
                else existing["saga_trace_json"]
            )
            conn.execute(
                """
                UPDATE orders
                SET status = ?, payment_ref = ?, saga_trace_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (new_status, final_ref, final_trace, now, order_id),
            )
        return self.get_by_id(order_id)
