"""
Observer Pattern (Event-Driven Pub/Sub) inside Notification Service.
NotificationEventBus (Subject) notifies all subscribed Observers when a domain event arrives.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Set

from services.notification_service.channels import BaseNotificationChannel


class EventObserver(ABC):
    @abstractmethod
    def accepts(self, event_type: str) -> bool:
        raise NotImplementedError

    @abstractmethod
    def update(self, event: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError


class ChannelNotificationObserver(EventObserver):
    def __init__(self, channel: BaseNotificationChannel, subscribed_events: Set[str]):
        self._channel = channel
        self._subscribed_events = subscribed_events

    def accepts(self, event_type: str) -> bool:
        return "*" in self._subscribed_events or event_type in self._subscribed_events

    def update(self, event: Dict[str, Any]) -> Dict[str, Any]:
        return self._channel.send(event)


class NotificationEventBus:
    """Subject in Observer Pattern."""

    def __init__(self) -> None:
        self._observers: List[EventObserver] = []

    def subscribe(self, observer: EventObserver) -> None:
        self._observers.append(observer)

    def publish(self, event: Dict[str, Any]) -> List[Dict[str, Any]]:
        dispatched: List[Dict[str, Any]] = []
        for observer in self._observers:
            if observer.accepts(event["event_type"]):
                dispatched.append(observer.update(event))
        return dispatched
