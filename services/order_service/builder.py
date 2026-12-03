"""
Builder Pattern for constructing complex Order domain objects cleanly step-by-step.
"""

from typing import Any, Dict, List

from services.order_service.discounts import DiscountStrategy, NoDiscountStrategy


class OrderBuilder:
    FREE_SHIPPING_THRESHOLD = 300_000.0
    STANDARD_SHIPPING_FEE = 25_000.0

    def __init__(self) -> None:
        self._user_id: int = 0
        self._customer_name: str = ""
        self._customer_email: str = ""
        self._customer_phone: str = ""
        self._shipping_address: str = ""
        self._payment_method: str = "vnpay"
        self._items: List[Dict[str, Any]] = []
        self._discount_strategy: DiscountStrategy = NoDiscountStrategy()

    def for_customer(self, user_id: int, name: str, email: str, phone: str) -> "OrderBuilder":
        self._user_id = user_id
        self._customer_name = name
        self._customer_email = email
        self._customer_phone = phone
        return self

    def with_shipping_address(self, address: str) -> "OrderBuilder":
        self._shipping_address = address
        return self

    def with_payment_method(self, method: str) -> "OrderBuilder":
        self._payment_method = method.lower()
        return self

    def add_item(self, item: Dict[str, Any]) -> "OrderBuilder":
        self._items.append(item)
        return self

    def with_discount_strategy(self, strategy: DiscountStrategy) -> "OrderBuilder":
        self._discount_strategy = strategy
        return self

    def build(self) -> Dict[str, Any]:
        if not self._items:
            raise ValueError("Đơn hàng phải có ít nhất 1 sản phẩm.")
        subtotal = sum(float(i["line_total"]) for i in self._items)
        discount_result = self._discount_strategy.calculate(subtotal)
        shipping_fee = 0.0 if subtotal >= self.FREE_SHIPPING_THRESHOLD else self.STANDARD_SHIPPING_FEE
        total_amount = max(0.0, subtotal - discount_result.discount_amount + shipping_fee)
        return {
            "user_id": self._user_id,
            "customer_name": self._customer_name,
            "customer_email": self._customer_email,
            "customer_phone": self._customer_phone,
            "shipping_address": self._shipping_address,
            "payment_method": self._payment_method,
            "items": self._items,
            "subtotal": subtotal,
            "discount_code": discount_result.code,
            "discount_amount": discount_result.discount_amount,
            "discount_strategy": discount_result.strategy_name,
            "discount_description": discount_result.description,
            "shipping_fee": shipping_fee,
            "total_amount": total_amount,
            "status": "PENDING",
        }
