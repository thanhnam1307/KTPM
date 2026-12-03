from typing import Optional
from pydantic import BaseModel, Field


class PaymentRequest(BaseModel):
    order_id: int
    user_id: int
    amount: float = Field(..., gt=0)
    method: str = Field(..., description="vnpay | momo | credit_card | cod | bank_transfer")
    simulate_failure: bool = False
    account_ref: Optional[str] = None


class RefundRequest(BaseModel):
    reason: str = "Order cancelled"
