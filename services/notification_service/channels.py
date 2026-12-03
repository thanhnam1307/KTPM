"""
Template Method Pattern for Notification Channels.
BaseNotificationChannel defines the invariant delivery pipeline:
  1. resolve_recipient(event)
  2. format_title(event)
  3. format_body(event)
  4. deliver(...) -> persists & returns dispatch record
Subclasses override only the channel-specific steps.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict

from services.notification_service.repository import SQLiteNotificationRepository


class BaseNotificationChannel(ABC):
    channel_name: str = "GENERIC"

    def __init__(self, repo: SQLiteNotificationRepository):
        self._repo = repo

    def send(self, event: Dict[str, Any]) -> Dict[str, Any]:
        """Template Method defining the skeleton algorithm."""
        recipient = self.resolve_recipient(event)
        title = self.format_title(event)
        body = self.format_body(event)
        return self.deliver(event, recipient, title, body)

    @abstractmethod
    def resolve_recipient(self, event: Dict[str, Any]) -> str:
        raise NotImplementedError

    @abstractmethod
    def format_title(self, event: Dict[str, Any]) -> str:
        raise NotImplementedError

    @abstractmethod
    def format_body(self, event: Dict[str, Any]) -> str:
        raise NotImplementedError

    def deliver(self, event: Dict[str, Any], recipient: str, title: str, body: str) -> Dict[str, Any]:
        return self._repo.save(
            user_id=event["user_id"],
            event_type=event["event_type"],
            channel=self.channel_name,
            recipient=recipient,
            title=title,
            body=body,
            pattern_info=f"Observer + Template Method ({self.__class__.__name__})",
        )


class EmailChannel(BaseNotificationChannel):
    channel_name = "EMAIL"

    def resolve_recipient(self, event: Dict[str, Any]) -> str:
        return event.get("recipient_email") or "customer@bookverse.vn"

    def format_title(self, event: Dict[str, Any]) -> str:
        titles = {
            "ORDER_PAID": f"[BookVerse] Xác nhận thanh toán đơn hàng #{event['payload'].get('order_id', '')}",
            "ORDER_CANCELLED": f"[BookVerse] Đơn hàng #{event['payload'].get('order_id', '')} đã bị hủy / hoàn tồn kho",
            "ORDER_STATUS_CHANGED": f"[BookVerse] Cập nhật trạng thái đơn hàng #{event['payload'].get('order_id', '')}",
            "USER_REGISTERED": "[BookVerse] Chào mừng bạn gia nhập BookVerse!",
        }
        return titles.get(event["event_type"], f"[BookVerse] Thông báo {event['event_type']}")

    def format_body(self, event: Dict[str, Any]) -> str:
        msg = event["payload"].get("message", "Hệ thống vừa ghi nhận sự kiện mới.")
        return f"Xin chào,\n{msg}\nTrân trọng, Đội ngũ BookVerse."


class SMSChannel(BaseNotificationChannel):
    channel_name = "SMS"

    def resolve_recipient(self, event: Dict[str, Any]) -> str:
        return event.get("recipient_phone") or "0901234567"

    def format_title(self, event: Dict[str, Any]) -> str:
        return f"SMS [{event['event_type']}]"

    def format_body(self, event: Dict[str, Any]) -> str:
        msg = event["payload"].get("message", "")
        return f"BookVerse: {msg}"[:160]


class InAppChannel(BaseNotificationChannel):
    channel_name = "IN_APP"

    def resolve_recipient(self, event: Dict[str, Any]) -> str:
        return f"user#{event['user_id']}"

    def format_title(self, event: Dict[str, Any]) -> str:
        mapping = {
            "ORDER_PAID": "Đặt hàng & thanh toán thành công",
            "ORDER_CANCELLED": "Đơn hàng đã hủy (Saga Rollback)",
            "ORDER_STATUS_CHANGED": "Cập nhật giao hàng",
            "USER_REGISTERED": "Chào mừng thành viên mới",
        }
        return mapping.get(event["event_type"], event["event_type"])

    def format_body(self, event: Dict[str, Any]) -> str:
        return event["payload"].get("message", "Bạn có thông báo mới.")


class AuditLogChannel(BaseNotificationChannel):
    channel_name = "AUDIT_LOG"

    def resolve_recipient(self, event: Dict[str, Any]) -> str:
        return "system-audit-stream"

    def format_title(self, event: Dict[str, Any]) -> str:
        return f"AUDIT::{event['event_type']}"

    def format_body(self, event: Dict[str, Any]) -> str:
        return f"user_id={event['user_id']} payload={event['payload']}"
