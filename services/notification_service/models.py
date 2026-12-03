from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class DomainEventRequest(BaseModel):
    event_type: str = Field(..., description="ORDER_PAID | ORDER_CANCELLED | ORDER_STATUS_CHANGED | USER_REGISTERED")
    user_id: int
    recipient_email: Optional[str] = "customer@bookverse.vn"
    recipient_phone: Optional[str] = "0901234567"
    payload: Dict[str, Any] = Field(default_factory=dict)
