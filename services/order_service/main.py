"""
Order Microservice (Port 8003).
Design Patterns:
- State Pattern: OrderState (PENDING -> PAID -> SHIPPING -> DELIVERED / CANCELLED)
- Builder Pattern: OrderBuilder
- Strategy Pattern: DiscountStrategy (BOOK10, SAVE50K, VIP20)
- Saga Pattern: OrderCheckoutSaga (Orchestration + Compensating Stock Release)
- Repository Pattern: SQLiteOrderRepository
"""

import os
from typing import Optional
import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from services.order_service.discounts import list_available_coupons, resolve_discount_strategy
from services.order_service.models import CheckoutRequest, OrderTransitionRequest
from services.order_service.repository import SQLiteOrderRepository
from services.order_service.saga import OrderCheckoutSaga
from services.order_service.states import OrderStateFactory

DB_PATH = os.getenv("ORDER_DB_PATH", os.path.join("data", "orders.db"))
BOOK_SERVICE_URL = os.getenv("BOOK_SERVICE_URL", "http://127.0.0.1:8002")
PAYMENT_SERVICE_URL = os.getenv("PAYMENT_SERVICE_URL", "http://127.0.0.1:8004")
NOTIFICATION_SERVICE_URL = os.getenv("NOTIFICATION_SERVICE_URL", "http://127.0.0.1:8005")

app = FastAPI(title="BookVerse Order Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

order_repo = SQLiteOrderRepository(DB_PATH)
checkout_saga = OrderCheckoutSaga(
    order_repo=order_repo,
    book_service_url=BOOK_SERVICE_URL,
    payment_service_url=PAYMENT_SERVICE_URL,
    notification_service_url=NOTIFICATION_SERVICE_URL,
)


@app.get("/health")
def health():
    return {
        "service": "order-service",
        "status": "UP",
        "port": 8003,
        "database": os.path.basename(DB_PATH),
        "patterns": [
            "Saga Orchestrator (OrderCheckoutSaga + Stock Compensation)",
            "State (Pending -> Paid -> Shipping -> Delivered / Cancelled)",
            "Builder (OrderBuilder)",
            "Strategy (DiscountStrategy: BOOK10, SAVE50K, VIP20)",
            "Repository (SQLiteOrderRepository)",
        ],
    }


@app.get("/orders/coupons")
def get_coupons():
    return {"coupons": list_available_coupons()}


@app.get("/orders/preview-discount")
def preview_discount(subtotal: float = Query(..., ge=0), coupon_code: Optional[str] = Query(default=None)):
    strategy = resolve_discount_strategy(coupon_code)
    res = strategy.calculate(subtotal)
    shipping_fee = 0.0 if subtotal >= 300_000 else 25_000.0
    return {
        "subtotal": subtotal,
        "coupon_code": res.code,
        "discount_amount": res.discount_amount,
        "description": res.description,
        "strategy_name": res.strategy_name,
        "shipping_fee": shipping_fee,
        "total_amount": max(0.0, subtotal - res.discount_amount + shipping_fee),
    }


@app.post("/orders/checkout")
async def checkout(req: CheckoutRequest):
    ok, result = await checkout_saga.execute(req)
    if not ok:
        raise HTTPException(
            status_code=result.get("status_code", 400),
            detail={
                "message": result.get("error", "Checkout thất bại"),
                "compensated": result.get("compensated", False),
                "order": result.get("order"),
                "saga_trace": result.get("saga_trace", []),
            },
        )
    return result


@app.get("/orders")
def list_orders(user_id: Optional[int] = Query(default=None)):
    return {"orders": order_repo.list_orders(user_id=user_id)}


@app.get("/orders/{order_id}")
def get_order(order_id: int):
    order = order_repo.get_by_id(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")
    return order


@app.post("/orders/{order_id}/transition")
async def transition_order_status(order_id: int, req: OrderTransitionRequest):
    """Demonstrates State Pattern: validates & applies legal order state transitions."""
    order = order_repo.get_by_id(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")

    current_state = OrderStateFactory.from_status(order["status"])
    try:
        next_state = current_state.transition(req.target_status)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    # If cancelling a PAID order, release stock & trigger payment refund
    if order["status"] == "PAID" and next_state.name == "CANCELLED":
        async with httpx.AsyncClient(timeout=4.0) as client:
            items = [{"book_id": i["book_id"], "quantity": i["quantity"]} for i in order["items"]]
            try:
                await client.post(f"{BOOK_SERVICE_URL}/books/release", json={"items": items})
                await client.post(f"{PAYMENT_SERVICE_URL}/payments/refund/{order_id}", json={"reason": req.note or "Hủy đơn hàng"})
            except Exception:
                pass

    updated = order_repo.update_status(order_id, next_state.name)

    # Notify observers about status change
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            await client.post(
                f"{NOTIFICATION_SERVICE_URL}/events",
                json={
                    "event_type": "ORDER_STATUS_CHANGED",
                    "user_id": order["user_id"],
                    "recipient_email": order["customer_email"],
                    "recipient_phone": order["customer_phone"],
                    "payload": {
                        "order_id": order_id,
                        "from_status": order["status"],
                        "to_status": next_state.name,
                        "message": f"Đơn hàng #{order_id} đã chuyển trạng thái: {order['status']} -> {next_state.name}.",
                    },
                },
            )
    except Exception:
        pass

    return {
        "order": updated,
        "transition": f"{order['status']} -> {next_state.name}",
        "pattern_applied": "State Pattern",
    }
