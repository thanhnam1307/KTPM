from typing import List, Optional
from pydantic import BaseModel, Field


class OrderItemRequest(BaseModel):
    book_id: int
    quantity: int = Field(..., gt=0)
    addons: List[str] = Field(default_factory=list)


class CheckoutRequest(BaseModel):
    user_id: int
    customer_name: str
    customer_email: str
    customer_phone: str = "0901234567"
    shipping_address: str = Field(..., min_length=5)
    payment_method: str = Field(default="vnpay")
    coupon_code: Optional[str] = None
    simulate_payment_failure: bool = False
    items: List[OrderItemRequest] = Field(..., min_length=1)


class OrderTransitionRequest(BaseModel):
    target_status: str = Field(..., description="PAID | SHIPPING | DELIVERED | CANCELLED")
    note: Optional[str] = ""
