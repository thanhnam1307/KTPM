"""
Adapter Pattern:
Adapts an incompatible legacy third-party banking SDK (LegacyBankWireSDK)
into our unified PaymentStrategy interface so the Payment Service can process
bank transfers seamlessly alongside modern gateways.
"""

import uuid
from typing import Dict, Any

from services.payment_service.strategies import PaymentExecutionResult, PaymentStrategy


class LegacyBankWireSDK:
    """Simulated incompatible third-party legacy banking system (Adaptee)."""

    def make_wire_transfer(self, iban_reference: str, amount_in_vnd_int: int, force_reject: bool = False) -> Dict[str, Any]:
        if force_reject:
            return {
                "status_code": "ERR_WIRE_502",
                "wire_id": f"WIRE-{uuid.uuid4().hex[:8].upper()}",
                "remarks": "Ngân hàng đối tác từ chối lệnh chuyển khoản (LegacyBankWireSDK).",
            }
        return {
            "status_code": "OK_200",
            "wire_id": f"WIRE-{uuid.uuid4().hex[:8].upper()}",
            "remarks": f"Chuyển khoản {amount_in_vnd_int:,} VND tới {iban_reference} hoàn tất.",
        }


class LegacyBankGatewayAdapter(PaymentStrategy):
    """
    Adapter Pattern:
    Wraps LegacyBankWireSDK and exposes the standard PaymentStrategy.pay(...) interface.
    """

    method_code = "bank_transfer"
    display_name = "Chuyển khoản ngân hàng"

    def __init__(self) -> None:
        self._legacy_sdk = LegacyBankWireSDK()

    def pay(self, order_id: int, amount: float, simulate_failure: bool = False, account_ref: str | None = None) -> PaymentExecutionResult:
        iban = account_ref or f"VN-BOOKVERSE-ORD-{order_id}"
        legacy_response = self._legacy_sdk.make_wire_transfer(
            iban_reference=iban,
            amount_in_vnd_int=int(round(amount)),
            force_reject=simulate_failure,
        )
        ok = legacy_response["status_code"] == "OK_200"
        return PaymentExecutionResult(
            success=ok,
            provider="LegacyBankWireSDK (via Adapter)",
            transaction_ref=legacy_response["wire_id"],
            fee=0.0,
            message=legacy_response["remarks"],
            pattern_info="Adapter Pattern (LegacyBankGatewayAdapter -> LegacyBankWireSDK)",
        )
