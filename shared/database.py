"""
Database Connection Manager using the Singleton Pattern (per database path).
Each microservice has its own isolated SQLite database file (Database-per-Service pattern).
"""

import os
import sqlite3
import threading
from contextlib import contextmanager
from typing import Dict, Generator


class SQLiteConnectionManager:
    """
    Singleton Pattern (Multiton variant keyed by db_path):
    Ensures each microservice shares a single thread-safe manager for its own SQLite database.
    """

    _instances: Dict[str, "SQLiteConnectionManager"] = {}
    _lock = threading.Lock()

    def __new__(cls, db_path: str) -> "SQLiteConnectionManager":
        abs_path = os.path.abspath(db_path)
        with cls._lock:
            if abs_path not in cls._instances:
                instance = super().__new__(cls)
                instance._db_path = abs_path
                instance._write_lock = threading.RLock()
                os.makedirs(os.path.dirname(abs_path), exist_ok=True)
                cls._instances[abs_path] = instance
            return cls._instances[abs_path]

    @property
    def db_path(self) -> str:
        return self._db_path

    @contextmanager
    def connection(self) -> Generator[sqlite3.Connection, None, None]:
        with self._write_lock:
            conn = sqlite3.connect(self._db_path, check_same_thread=False)
            conn.row_factory = sqlite3.Row
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            finally:
                conn.close()
