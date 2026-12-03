"""
Strategy Pattern for Discount & Promotion Calculation.
Allows adding new promotional campaigns without modifying the OrderBuilder or checkout flow.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Dict, List, Optional


@dataclass
class DiscountResult:
    code: str
    discount_amount: float
    description: str
    strategy_name: str


class DiscountStrategy(ABC):
    @abstractmethod
    def calculate(self, subtotal: float) -> DiscountResult:
        raise NotImplementedError


class NoDiscountStrategy(DiscountStrategy):
    def calculate(self, subtotal: float) -> DiscountResult:
        return DiscountResult(
            code="",
            discount_amount=0.0,
            description="Không áp dụng mã giảm giá",
            strategy_name="NoDiscountStrategy",
        )


class PercentageDiscountStrategy(DiscountStrategy):
    def __init__(self, code: str, percent: float, max_discount: float):
        self._code = code
        self._percent = percent
        self._max_discount = max_discount

    def calculate(self, subtotal: float) -> DiscountResult:
        raw = subtotal * (self._percent / 100.0)
        amount = min(round(raw, 0), self._max_discount)
        return DiscountResult(
            code=self._code,
            discount_amount=amount,
            description=f"Giảm {int(self._percent)}% (tối đa {self._max_discount:,.0f}đ)",
            strategy_name="PercentageDiscountStrategy",
        )


class FixedAmountDiscountStrategy(DiscountStrategy):
    def __init__(self, code: str, fixed_amount: float, min_order: float):
        self._code = code
        self._fixed_amount = fixed_amount
        self._min_order = min_order

    def calculate(self, subtotal: float) -> DiscountResult:
        if subtotal < self._min_order:
            return DiscountResult(
                code=self._code,
                discount_amount=0.0,
                description=f"Mã {self._code} yêu cầu đơn tối thiểu {self._min_order:,.0f}đ",
                strategy_name="FixedAmountDiscountStrategy",
            )
        amount = min(self._fixed_amount, subtotal)
        return DiscountResult(
            code=self._code,
            discount_amount=amount,
            description=f"Giảm trực tiếp {self._fixed_amount:,.0f}đ cho đơn từ {self._min_order:,.0f}đ",
            strategy_name="FixedAmountDiscountStrategy",
        )


COUPON_STRATEGIES: Dict[str, DiscountStrategy] = {
    "BOOK10": PercentageDiscountStrategy("BOOK10", percent=10, max_discount=100_000),
    "VIP20": PercentageDiscountStrategy("VIP20", percent=20, max_discount=200_000),
    "SAVE50K": FixedAmountDiscountStrategy("SAVE50K", fixed_amount=50_000, min_order=200_000),
}


def resolve_discount_strategy(coupon_code: Optional[str]) -> DiscountStrategy:
    if not coupon_code or not coupon_code.strip():
        return NoDiscountStrategy()
    return COUPON_STRATEGIES.get(coupon_code.strip().upper(), NoDiscountStrategy())


def list_available_coupons() -> List[Dict[str, str]]:
    return [
        {"code": "BOOK10", "summary": "Giảm 10% (tối đa 100.000đ)", "strategy": "PercentageDiscountStrategy"},
        {"code": "SAVE50K", "summary": "Giảm 50.000đ cho đơn từ 200.000đ", "strategy": "FixedAmountDiscountStrategy"},
        {"code": "VIP20", "summary": "Giảm 20% thành viên VIP (tối đa 200.000đ)", "strategy": "PercentageDiscountStrategy"},
    ]
