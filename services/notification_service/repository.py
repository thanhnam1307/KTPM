"""
Repository Pattern for Notification Service (Database-per-Service: data/notifications.db).
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from shared.database import SQLiteConnectionManager


class SQLiteNotificationRepository:
    def __init__(self, db_path: str):
        self._db = SQLiteConnectionManager(db_path)
        self._init_schema()

    def _init_schema(self) -> None:
        with self._db.connection() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS notifications (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    event_type TEXT NOT NULL,
                    channel TEXT NOT NULL,
                    recipient TEXT NOT NULL,
                    title TEXT NOT NULL,
                    body TEXT NOT NULL,
                    is_read INTEGER NOT NULL DEFAULT 0,
                    pattern_info TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )

    def save(
        self,
        user_id: int,
        event_type: str,
        channel: str,
        recipient: str,
        title: str,
        body: str,
        pattern_info: str,
    ) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._db.connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO notifications (user_id, event_type, channel, recipient, title, body, is_read, pattern_info, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
                """,
                (user_id, event_type, channel, recipient, title, body, pattern_info, now),
            )
            row = conn.execute("SELECT * FROM notifications WHERE id = ?", (cur.lastrowid,)).fetchone()
            return dict(row)

    def list_notifications(self, user_id: Optional[int] = None, limit: int = 50) -> List[Dict[str, Any]]:
        with self._db.connection() as conn:
            if user_id is not None:
                rows = conn.execute(
                    "SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT ?",
                    (user_id, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM notifications ORDER BY id DESC LIMIT ?",
                    (limit,),
                ).fetchall()
            return [dict(r) for r in rows]

    def mark_all_read(self, user_id: int) -> int:
        with self._db.connection() as conn:
            cur = conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0", (user_id,))
            return cur.rowcount
