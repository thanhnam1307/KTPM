"""
State Pattern for Order Lifecycle Management.
Enforces valid state transitions without sprawling if/elif chains:
  PENDING   -> PAID, CANCELLED
  PAID      -> SHIPPING, CANCELLED
  SHIPPING  -> DELIVERED
  DELIVERED -> (terminal)
  CANCELLED -> (terminal)
"""

from abc import ABC, abstractmethod
from typing import Dict, List, Type


class OrderState(ABC):
    name: str = ""

    @abstractmethod
    def allowed_transitions(self) -> List[str]:
        raise NotImplementedError

    def can_transition_to(self, target: str) -> bool:
        return target.upper() in self.allowed_transitions()

    def transition(self, target: str) -> "OrderState":
        target_upper = target.upper()
        if not self.can_transition_to(target_upper):
            allowed = ", ".join(self.allowed_transitions()) or "không có (trạng thái cuối)"
            raise ValueError(
                f"State Pattern chặn chuyển trạng thái không hợp lệ: {self.name} -> {target_upper}. "
                f"Các trạng thái hợp lệ tiếp theo: {allowed}."
            )
        return OrderStateFactory.from_status(target_upper)


class PendingState(OrderState):
    name = "PENDING"

    def allowed_transitions(self) -> List[str]:
        return ["PAID", "CANCELLED"]


class PaidState(OrderState):
    name = "PAID"

    def allowed_transitions(self) -> List[str]:
        return ["SHIPPING", "CANCELLED"]


class ShippingState(OrderState):
    name = "SHIPPING"

    def allowed_transitions(self) -> List[str]:
        return ["DELIVERED"]


class DeliveredState(OrderState):
    name = "DELIVERED"

    def allowed_transitions(self) -> List[str]:
        return []


class CancelledState(OrderState):
    name = "CANCELLED"

    def allowed_transitions(self) -> List[str]:
        return []


class OrderStateFactory:
    _states: Dict[str, Type[OrderState]] = {
        "PENDING": PendingState,
        "PAID": PaidState,
        "SHIPPING": ShippingState,
        "DELIVERED": DeliveredState,
        "CANCELLED": CancelledState,
    }

    @classmethod
    def from_status(cls, status: str) -> OrderState:
        state_cls = cls._states.get(status.upper())
        if not state_cls:
            raise ValueError(f"Trạng thái đơn hàng không tồn tại: {status}")
        return state_cls()
