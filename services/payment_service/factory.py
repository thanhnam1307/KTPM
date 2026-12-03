"""
Factory Method Pattern for creating PaymentStrategy instances.
Decouples HTTP handlers from concrete payment gateway classes.
"""

from typing import Dict, List, Type

from services.payment_service.adapter import LegacyBankGatewayAdapter
from services.payment_service.strategies import (
    CODStrategy,
    CreditCardStrategy,
    MoMoWalletStrategy,
    PaymentStrategy,
    VNPayQRStrategy,
)


class PaymentStrategyFactory:
    _registry: Dict[str, Type[PaymentStrategy]] = {
        "vnpay": VNPayQRStrategy,
        "momo": MoMoWalletStrategy,
        "credit_card": CreditCardStrategy,
        "cod": CODStrategy,
        "bank_transfer": LegacyBankGatewayAdapter,
    }

    @classmethod
    def create(cls, method: str) -> PaymentStrategy:
        key = method.strip().lower()
        strategy_cls = cls._registry.get(key)
        if not strategy_cls:
            supported = ", ".join(cls._registry.keys())
            raise ValueError(f"Phương thức thanh toán '{method}' không được hỗ trợ. Hỗ trợ: {supported}")
        return strategy_cls()

    @classmethod
    def list_methods(cls) -> List[Dict[str, str]]:
        return [
            {
                "code": code,
                "name": strategy_cls.display_name,
                "pattern": "Adapter + Strategy" if code == "bank_transfer" else "Factory + Strategy",
            }
            for code, strategy_cls in cls._registry.items()
        ]
