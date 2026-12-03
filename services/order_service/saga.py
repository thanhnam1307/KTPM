"""
Saga Pattern (Orchestration-based Distributed Transaction) for Order Checkout.
Coordinates across Book Service, Order Service, Payment Service, and Notification Service:
  Step 1: Quote items with Decorator Pattern (Book Service)
  Step 2: Build & persist PENDING Order (OrderBuilder + DiscountStrategy)
  Step 3: Reserve inventory (Book Service)
  Step 4: Execute Payment (Payment Service: Factory + Strategy + Adapter)
  Step 5a (Success): Transition Order PENDING -> PAID (State Pattern), emit ORDER_PAID event
  Step 5b (Failure -> Compensation): Release reserved inventory in Book Service,
          transition Order PENDING -> CANCELLED, emit ORDER_CANCELLED event.
"""

from typing import Any, Dict, List, Tuple
import httpx

from services.order_service.builder import OrderBuilder
from services.order_service.discounts import resolve_discount_strategy
from services.order_service.models import CheckoutRequest
from services.order_service.repository import SQLiteOrderRepository
from services.order_service.states import OrderStateFactory


class OrderCheckoutSaga:
    def __init__(
        self,
        order_repo: SQLiteOrderRepository,
        book_service_url: str,
        payment_service_url: str,
        notification_service_url: str,
    ):
        self._repo = order_repo
        self._book_url = book_service_url.rstrip("/")
        self._payment_url = payment_service_url.rstrip("/")
        self._notif_url = notification_service_url.rstrip("/")

    async def _emit_notification(self, event_type: str, req: CheckoutRequest, payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                resp = await client.post(
                    f"{self._notif_url}/events",
                    json={
                        "event_type": event_type,
                        "user_id": req.user_id,
                        "recipient_email": req.customer_email,
                        "recipient_phone": req.customer_phone,
                        "payload": payload,
                    },
                )
                if resp.status_code < 400:
                    return resp.json()
        except Exception:
            pass
        return {"channels": [], "dispatched_count": 0}

    async def execute(self, req: CheckoutRequest) -> Tuple[bool, Dict[str, Any]]:
        trace: List[Dict[str, Any]] = []

        async with httpx.AsyncClient(timeout=6.0) as client:
            # STEP 1: Fetch decorated quotes from Book Service (Decorator Pattern)
            builder = (
                OrderBuilder()
                .for_customer(req.user_id, req.customer_name, req.customer_email, req.customer_phone)
                .with_shipping_address(req.shipping_address)
                .with_payment_method(req.payment_method)
                .with_discount_strategy(resolve_discount_strategy(req.coupon_code))
            )

            for item in req.items:
                quote_resp = await client.post(
                    f"{self._book_url}/books/quote",
                    json={"book_id": item.book_id, "quantity": item.quantity, "addons": item.addons},
                )
                if quote_resp.status_code != 200:
                    detail = quote_resp.json().get("detail", "Không thể lấy báo giá sách.")
                    return False, {"error": detail, "status_code": quote_resp.status_code, "saga_trace": trace}
                quote = quote_resp.json()
                builder.add_item(
                    {
                        "book_id": quote["book_id"],
                        "title": quote["title"],
                        "decorated_description": quote["decorated_description"],
                        "base_price": quote["base_price"],
                        "unit_price": quote["unit_price"],
                        "quantity": quote["quantity"],
                        "addons": item.addons,
                        "breakdown": quote["breakdown"],
                        "line_total": quote["line_total"],
                    }
                )

            trace.append(
                {
                    "step": 1,
                    "service": "book-service",
                    "action": "QUOTE_WITH_DECORATORS",
                    "status": "SUCCESS",
                    "detail": f"Đã tính giá {len(req.items)} đầu sách với Decorator Pattern.",
                }
            )

            # STEP 2: Build and persist PENDING Order (Builder + Strategy Pattern)
            order_payload = builder.build()
            order_payload["saga_trace"] = trace
            order = self._repo.create(order_payload)
            trace.append(
                {
                    "step": 2,
                    "service": "order-service",
                    "action": "CREATE_PENDING_ORDER",
                    "status": "SUCCESS",
                    "detail": f"Tạo đơn #{order['id']} (PENDING) — tổng {order['total_amount']:,.0f}đ ({order['discount_strategy']}).",
                }
            )

            # STEP 3: Reserve stock in Book Service
            reserve_items = [{"book_id": i.book_id, "quantity": i.quantity} for i in req.items]
            reserve_resp = await client.post(f"{self._book_url}/books/reserve", json={"items": reserve_items})
            if reserve_resp.status_code != 200:
                reason = reserve_resp.json().get("detail", "Hết hàng trong kho.")
                trace.append(
                    {
                        "step": 3,
                        "service": "book-service",
                        "action": "RESERVE_STOCK",
                        "status": "FAILED",
                        "detail": reason,
                    }
                )
                next_state = OrderStateFactory.from_status("PENDING").transition("CANCELLED")
                cancelled_order = self._repo.update_status(order["id"], next_state.name, saga_trace=trace)
                return False, {"error": reason, "status_code": 409, "order": cancelled_order, "saga_trace": trace}

            trace.append(
                {
                    "step": 3,
                    "service": "book-service",
                    "action": "RESERVE_STOCK",
                    "status": "SUCCESS",
                    "detail": "Đã giữ tồn kho thành công trong Book Service.",
                }
            )

            # STEP 4: Execute Payment in Payment Service (Factory + Strategy + Adapter)
            pay_resp = await client.post(
                f"{self._payment_url}/payments/process",
                json={
                    "order_id": order["id"],
                    "user_id": req.user_id,
                    "amount": order["total_amount"],
                    "method": req.payment_method,
                    "simulate_failure": req.simulate_payment_failure,
                },
            )

            if pay_resp.status_code != 200:
                # COMPENSATION PATH: Release reserved stock & cancel order
                detail_obj = pay_resp.json().get("detail", {})
                fail_msg = detail_obj.get("message", str(detail_obj)) if isinstance(detail_obj, dict) else str(detail_obj)
                trace.append(
                    {
                        "step": 4,
                        "service": "payment-service",
                        "action": "PROCESS_PAYMENT",
                        "status": "FAILED",
                        "detail": fail_msg,
                    }
                )

                await client.post(f"{self._book_url}/books/release", json={"items": reserve_items})
                trace.append(
                    {
                        "step": 5,
                        "service": "book-service",
                        "action": "COMPENSATE_RELEASE_STOCK",
                        "status": "COMPENSATED",
                        "detail": "Saga Compensation: Đã hoàn trả toàn bộ tồn kho về Book Service.",
                    }
                )

                next_state = OrderStateFactory.from_status("PENDING").transition("CANCELLED")
                cancelled_order = self._repo.update_status(order["id"], next_state.name, saga_trace=trace)

                notif = await self._emit_notification(
                    "ORDER_CANCELLED",
                    req,
                    {
                        "order_id": order["id"],
                        "message": f"Đơn hàng #{order['id']} thanh toán thất bại ({fail_msg}). Hệ thống đã tự động hoàn trả tồn kho (Saga Rollback).",
                    },
                )
                trace.append(
                    {
                        "step": 6,
                        "service": "notification-service",
                        "action": "EMIT_ORDER_CANCELLED",
                        "status": "SUCCESS",
                        "detail": f"Observer Pattern đã phát thông báo qua: {', '.join(notif.get('channels', [])) or 'IN_APP'}.",
                    }
                )
                cancelled_order = self._repo.update_status(order["id"], next_state.name, saga_trace=trace)
                return False, {
                    "error": fail_msg,
                    "status_code": 402,
                    "compensated": True,
                    "order": cancelled_order,
                    "saga_trace": trace,
                }

            payment = pay_resp.json()["payment"]
            trace.append(
                {
                    "step": 4,
                    "service": "payment-service",
                    "action": "PROCESS_PAYMENT",
                    "status": "SUCCESS",
                    "detail": f"{payment['message']} [{payment['pattern_info']}] (Ref: {payment['transaction_ref']})",
                }
            )

            # STEP 5: Transition PENDING -> PAID (State Pattern)
            paid_state = OrderStateFactory.from_status("PENDING").transition("PAID")
            notif = await self._emit_notification(
                "ORDER_PAID",
                req,
                {
                    "order_id": order["id"],
                    "amount": order["total_amount"],
                    "transaction_ref": payment["transaction_ref"],
                    "message": f"Đơn hàng #{order['id']} ({order['total_amount']:,.0f}đ) đã thanh toán thành công qua {payment['provider']}. Mã GD: {payment['transaction_ref']}.",
                },
            )
            trace.append(
                {
                    "step": 5,
                    "service": "notification-service",
                    "action": "EMIT_ORDER_PAID",
                    "status": "SUCCESS",
                    "detail": f"Observer Pattern đã gửi thông báo qua: {', '.join(notif.get('channels', [])) or 'IN_APP'}.",
                }
            )

            final_order = self._repo.update_status(
                order["id"],
                paid_state.name,
                payment_ref=payment["transaction_ref"],
                saga_trace=trace,
            )
            return True, {"order": final_order, "payment": payment, "saga_trace": trace}
