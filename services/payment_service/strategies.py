"""
Strategy Pattern for Payment Methods.
Each strategy encapsulates its own processing logic, transaction fee, and gateway behavior.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
import uuid


@dataclass
class PaymentExecutionResult:
    success: bool
    provider: str
    transaction_ref: str
    fee: float
    message: str
    pattern_info: str


class PaymentStrategy(ABC):
    method_code: str = ""
    display_name: str = ""

    @abstractmethod
    def pay(self, order_id: int, amount: float, simulate_failure: bool = False, account_ref: str | None = None) -> PaymentExecutionResult:
        raise NotImplementedError


class VNPayQRStrategy(PaymentStrategy):
    method_code = "vnpay"
    display_name = "VNPay QR"

    def pay(self, order_id: int, amount: float, simulate_failure: bool = False, account_ref: str | None = None) -> PaymentExecutionResult:
        ref = f"VNP-{order_id}-{uuid.uuid4().hex[:8].upper()}"
        if simulate_failure:
            return PaymentExecutionResult(
                success=False,
                provider="VNPay QR Gateway",
                transaction_ref=ref,
                fee=0.0,
                message="VNPay QR từ chối giao dịch (mô phỏng lỗi để kiểm thử Saga Compensation).",
                pattern_info="Strategy Pattern (VNPayQRStrategy)",
            )
        return PaymentExecutionResult(
            success=True,
            provider="VNPay QR Gateway",
            transaction_ref=ref,
            fee=0.0,
            message=f"Thanh toán VNPay QR thành công {amount:,.0f}đ.",
            pattern_info="Strategy Pattern (VNPayQRStrategy)",
        )


class MoMoWalletStrategy(PaymentStrategy):
    method_code = "momo"
    display_name = "Ví MoMo"

    def pay(self, order_id: int, amount: float, simulate_failure: bool = False, account_ref: str | None = None) -> PaymentExecutionResult:
        ref = f"MOMO-{order_id}-{uuid.uuid4().hex[:8].upper()}"
        if simulate_failure:
            return PaymentExecutionResult(
                success=False,
                provider="MoMo E-Wallet",
                transaction_ref=ref,
                fee=0.0,
                message="Ví MoMo không đủ số dư (mô phỏng lỗi thanh toán).",
                pattern_info="Strategy Pattern (MoMoWalletStrategy)",
            )
        return PaymentExecutionResult(
            success=True,
            provider="MoMo E-Wallet",
            transaction_ref=ref,
            fee=0.0,
            message=f"Thanh toán qua Ví MoMo thành công {amount:,.0f}đ.",
            pattern_info="Strategy Pattern (MoMoWalletStrategy)",
        )


class CreditCardStrategy(PaymentStrategy):
    method_code = "credit_card"
    display_name = "Thẻ tín dụng / Visa / MasterCard"

    def pay(self, order_id: int, amount: float, simulate_failure: bool = False, account_ref: str | None = None) -> PaymentExecutionResult:
        ref = f"CARD-{order_id}-{uuid.uuid4().hex[:8].upper()}"
        fee = round(amount * 0.015, 0)  # 1.5% international card processing fee
        if simulate_failure:
            return PaymentExecutionResult(
                success=False,
                provider="Stripe/Visa Card Processor",
                transaction_ref=ref,
                fee=fee,
                message="Thẻ tín dụng bị ngân hàng phát hành từ chối.",
                pattern_info="Strategy Pattern (CreditCardStrategy)",
            )
        return PaymentExecutionResult(
            success=True,
            provider="Stripe/Visa Card Processor",
            transaction_ref=ref,
            fee=fee,
            message=f"Thanh toán thẻ thành công {amount:,.0f}đ (phí xử lý {fee:,.0f}đ).",
            pattern_info="Strategy Pattern (CreditCardStrategy)",
        )


class CODStrategy(PaymentStrategy):
    method_code = "cod"
    display_name = "Thanh toán khi nhận hàng (COD)"

    def pay(self, order_id: int, amount: float, simulate_failure: bool = False, account_ref: str | None = None) -> PaymentExecutionResult:
        ref = f"COD-{order_id}-{uuid.uuid4().hex[:8].upper()}"
        if simulate_failure:
            return PaymentExecutionResult(
                success=False,
                provider="BookVerse COD Logistics",
                transaction_ref=ref,
                fee=0.0,
                message="Khu vực tạm ngừng hỗ trợ COD (mô phỏng lỗi).",
                pattern_info="Strategy Pattern (CODStrategy)",
            )
        return PaymentExecutionResult(
            success=True,
            provider="BookVerse COD Logistics",
            transaction_ref=ref,
            fee=0.0,
            message=f"Đã xác nhận đơn COD {amount:,.0f}đ — thanh toán khi nhận hàng.",
            pattern_info="Strategy Pattern (CODStrategy)",
        )
