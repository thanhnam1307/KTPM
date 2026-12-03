"""
Notification Microservice (Port 8005).
Design Patterns:
- Observer Pattern: NotificationEventBus dispatches domain events to multiple channel observers
- Template Method Pattern: BaseNotificationChannel (Email, SMS, InApp, AuditLog)
- Repository Pattern: SQLiteNotificationRepository
"""

import os
from typing import Optional
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from services.notification_service.channels import (
    AuditLogChannel,
    EmailChannel,
    InAppChannel,
    SMSChannel,
)
from services.notification_service.models import DomainEventRequest
from services.notification_service.observer import ChannelNotificationObserver, NotificationEventBus
from services.notification_service.repository import SQLiteNotificationRepository

DB_PATH = os.getenv("NOTIFICATION_DB_PATH", os.path.join("data", "notifications.db"))

app = FastAPI(title="BookVerse Notification Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

notif_repo = SQLiteNotificationRepository(DB_PATH)
event_bus = NotificationEventBus()

# Subscribe Observers to the EventBus (Observer Pattern)
event_bus.subscribe(ChannelNotificationObserver(InAppChannel(notif_repo), {"*"}))
event_bus.subscribe(ChannelNotificationObserver(EmailChannel(notif_repo), {"ORDER_PAID", "ORDER_CANCELLED", "USER_REGISTERED"}))
event_bus.subscribe(ChannelNotificationObserver(SMSChannel(notif_repo), {"ORDER_PAID", "ORDER_STATUS_CHANGED"}))
event_bus.subscribe(ChannelNotificationObserver(AuditLogChannel(notif_repo), {"*"}))


@app.get("/health")
def health():
    return {
        "service": "notification-service",
        "status": "UP",
        "port": 8005,
        "database": os.path.basename(DB_PATH),
        "patterns": [
            "Observer (NotificationEventBus -> Email, SMS, InApp, AuditLog)",
            "Template Method (BaseNotificationChannel)",
            "Repository (SQLiteNotificationRepository)",
        ],
    }


@app.post("/events")
def receive_event(req: DomainEventRequest):
    dispatched = event_bus.publish(req.model_dump())
    return {
        "received": True,
        "event_type": req.event_type,
        "dispatched_count": len(dispatched),
        "channels": [d["channel"] for d in dispatched],
        "notifications": dispatched,
    }


@app.get("/notifications")
def list_notifications(user_id: Optional[int] = Query(default=None), limit: int = Query(default=40, le=100)):
    items = notif_repo.list_notifications(user_id=user_id, limit=limit)
    unread_count = sum(1 for item in items if item["is_read"] == 0 and item["channel"] == "IN_APP")
    return {"notifications": items, "unread_count": unread_count}


@app.post("/notifications/read-all")
def mark_read(user_id: int = Query(...)):
    updated = notif_repo.mark_all_read(user_id)
    return {"updated": updated}
