"""
Automated Verification Suite for BookVerse Microservices & Design Patterns.
Tests both unit-level Design Patterns and live end-to-end Microservices workflows
(including Saga Checkout & Saga Compensating Transaction).
"""

import asyncio
import os
import sys
import tempfile

# Ensure project root is on sys.path
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from shared.database import SQLiteConnectionManager
from shared.security import TokenManager
from services.book_service.decorators import apply_book_decorators
from services.book_service.repository import BookQueryBuilder
from services.order_service.builder import OrderBuilder
from services.order_service.discounts import resolve_discount_strategy
from services.order_service.states import OrderStateFactory
from services.payment_service.factory import PaymentStrategyFactory
from services.api_gateway.circuit_breaker import CircuitBreaker, CircuitBreakerOpenError
from services.notification_service.repository import SQLiteNotificationRepository
from services.notification_service.channels import EmailChannel, InAppChannel, SMSChannel
from services.notification_service.observer import ChannelNotificationObserver, NotificationEventBus


def test_singleton_pattern():
    t1 = TokenManager()
    t2 = TokenManager()
    assert t1 is t2, "TokenManager must be a Singleton"
    token = t1.create_token(1, "a@b.com", "Alice", "customer")
    payload = t2.verify_token(token)
    assert payload is not None and payload["email"] == "a@b.com"

    with tempfile.TemporaryDirectory() as tmp:
        db_file = os.path.join(tmp, "test.db")
        m1 = SQLiteConnectionManager(db_file)
        m2 = SQLiteConnectionManager(db_file)
        assert m1 is m2, "SQLiteConnectionManager must be Singleton per db_path"
    print("[PASS] Singleton Pattern (TokenManager & SQLiteConnectionManager)")


def test_decorator_pattern():
    decorated = apply_book_decorators("Clean Architecture", 290_000, ["gift_wrap", "ebook_bundle", "signed_edition"])
    assert decorated.get_unit_price() == 290_000 + 15_000 + 25_000 + 50_000
    assert len(decorated.get_breakdown()) == 4
    print("[PASS] Decorator Pattern (GiftWrap + EbookBundle + SignedEdition)")


def test_builder_and_discount_strategy():
    sql, params = (
        BookQueryBuilder()
        .with_search("microservices")
        .with_category("Công nghệ")
        .with_price_range(100_000, 500_000)
        .only_in_stock(True)
        .sort_by("price_asc")
        .build()
    )
    assert "WHERE" in sql and "ORDER BY price ASC" in sql and len(params) == 6

    order = (
        OrderBuilder()
        .for_customer(2, "Minh Anh", "khachhang@bookverse.vn", "0909123456")
        .with_shipping_address("Q1, HCM")
        .with_payment_method("vnpay")
        .add_item({"book_id": 1, "title": "Design Patterns", "line_total": 320_000, "quantity": 1})
        .with_discount_strategy(resolve_discount_strategy("BOOK10"))
        .build()
    )
    assert order["discount_amount"] == 32_000
    assert order["shipping_fee"] == 0.0  # Free shipping >= 300k
    assert order["total_amount"] == 288_000
    print("[PASS] Builder Pattern (BookQueryBuilder & OrderBuilder) + Discount Strategy")


def test_payment_factory_strategy_and_adapter():
    vnpay = PaymentStrategyFactory.create("vnpay")
    res1 = vnpay.pay(order_id=10, amount=200_000)
    assert res1.success and "VNPayQRStrategy" in res1.pattern_info

    bank = PaymentStrategyFactory.create("bank_transfer")
    res2 = bank.pay(order_id=11, amount=350_000)
    assert res2.success and "Adapter Pattern" in res2.pattern_info and res2.transaction_ref.startswith("WIRE-")

    fail_res = bank.pay(order_id=12, amount=350_000, simulate_failure=True)
    assert not fail_res.success
    print("[PASS] Factory Method + Strategy + Adapter Pattern (LegacyBankGatewayAdapter)")


def test_state_pattern():
    state = OrderStateFactory.from_status("PENDING")
    state = state.transition("PAID")
    state = state.transition("SHIPPING")
    state = state.transition("DELIVERED")
    assert state.name == "DELIVERED"
    try:
        state.transition("CANCELLED")
        raise AssertionError("Delivered order should not transition to CANCELLED")
    except ValueError:
        pass
    print("[PASS] State Pattern (Order lifecycle & illegal transition blocking)")


def test_observer_and_template_method():
    with tempfile.TemporaryDirectory() as tmp:
        repo = SQLiteNotificationRepository(os.path.join(tmp, "notif.db"))
        bus = NotificationEventBus()
        bus.subscribe(ChannelNotificationObserver(InAppChannel(repo), {"*"}))
        bus.subscribe(ChannelNotificationObserver(EmailChannel(repo), {"ORDER_PAID"}))
        bus.subscribe(ChannelNotificationObserver(SMSChannel(repo), {"ORDER_PAID"}))

        dispatched = bus.publish(
            {
                "event_type": "ORDER_PAID",
                "user_id": 1,
                "recipient_email": "test@bookverse.vn",
                "recipient_phone": "0909123456",
                "payload": {"order_id": 99, "message": "Đơn #99 thanh toán thành công"},
            }
        )
        channels = {d["channel"] for d in dispatched}
        assert channels == {"IN_APP", "EMAIL", "SMS"}
    print("[PASS] Observer Pattern + Template Method Pattern (Multi-channel dispatch)")


async def test_circuit_breaker_pattern():
    cb = CircuitBreaker("demo-service", failure_threshold=2, recovery_timeout=0.1)

    async def fail_fn():
        raise RuntimeError("boom")

    async def ok_fn():
        return "ok"

    for _ in range(2):
        try:
            await cb.call(fail_fn)
        except RuntimeError:
            pass
    assert cb.state == "OPEN"

    try:
        await cb.call(ok_fn)
        raise AssertionError("Expected CircuitBreakerOpenError while OPEN")
    except CircuitBreakerOpenError:
        pass

    await asyncio.sleep(0.15)
    assert await cb.call(ok_fn) == "ok"
    assert cb.state == "CLOSED"
    print("[PASS] Circuit Breaker Pattern (CLOSED -> OPEN -> HALF_OPEN -> CLOSED)")


async def test_live_e2e_microservices(gateway_url: str = "http://127.0.0.1:8000"):
    import httpx

    async with httpx.AsyncClient(timeout=8.0) as client:
        # 1. Check all services UP via Gateway Aggregator (Facade)
        arch = (await client.get(f"{gateway_url}/api/system/architecture")).json()
        down = [s["service"] for s in arch["services"] if s["status"] != "UP"]
        assert not down, f"Services down: {down}"
        print("[PASS] E2E Facade Aggregator: All 5 microservices UP")

        # 2. Login as customer
        login_res = await client.post(
            f"{gateway_url}/api/auth/login",
            json={"email": "khachhang@bookverse.vn", "password": "123456"},
        )
        assert login_res.status_code == 200
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 3. Check initial stock of Book #1
        book1_before = (await client.get(f"{gateway_url}/api/books/1")).json()
        initial_stock = book1_before["stock"]

        # 4. Run FAILED Saga Checkout -> verify stock is automatically compensated!
        fail_checkout = await client.post(
            f"{gateway_url}/api/orders/checkout",
            headers=headers,
            json={
                "user_id": 2,
                "customer_name": "Nguyễn Minh Anh",
                "customer_email": "khachhang@bookverse.vn",
                "shipping_address": "123 Lê Lợi, Q1, TP.HCM",
                "payment_method": "bank_transfer",
                "coupon_code": "BOOK10",
                "simulate_payment_failure": True,
                "items": [{"book_id": 1, "quantity": 2, "addons": ["gift_wrap"]}],
            },
        )
        assert fail_checkout.status_code == 402
        fail_detail = fail_checkout.json()["detail"]
        assert fail_detail["compensated"] is True
        book1_after_rollback = (await client.get(f"{gateway_url}/api/books/1")).json()
        assert book1_after_rollback["stock"] == initial_stock, "Stock must be restored by Saga Compensation!"
        print("[PASS] E2E Saga Compensation: Payment failed -> Stock automatically restored & Order CANCELLED")

        # 5. Run SUCCESSFUL Saga Checkout with Decorator + Discount Strategy + Legacy Bank Adapter
        ok_checkout = await client.post(
            f"{gateway_url}/api/orders/checkout",
            headers=headers,
            json={
                "user_id": 2,
                "customer_name": "Nguyễn Minh Anh",
                "customer_email": "khachhang@bookverse.vn",
                "shipping_address": "123 Lê Lợi, Q1, TP.HCM",
                "payment_method": "bank_transfer",
                "coupon_code": "BOOK10",
                "simulate_payment_failure": False,
                "items": [{"book_id": 1, "quantity": 1, "addons": ["gift_wrap", "ebook_bundle"]}],
            },
        )
        assert ok_checkout.status_code == 200, ok_checkout.text
        order = ok_checkout.json()["order"]
        assert order["status"] == "PAID"
        book1_after_ok = (await client.get(f"{gateway_url}/api/books/1")).json()
        assert book1_after_ok["stock"] == initial_stock - 1
        print(f"[PASS] E2E Saga Checkout: Order #{order['id']} PAID ({order['total_amount']:,.0f} VND), Stock decremented")

        # 6. Verify Observer Pattern created multi-channel notifications
        notifs = (await client.get(f"{gateway_url}/api/notifications", headers=headers)).json()["notifications"]
        assert len(notifs) >= 3
        print(f"[PASS] E2E Notification Observer: {len(notifs)} notifications persisted across channels")

        # 7. Admin State Pattern transition: PAID -> SHIPPING -> DELIVERED
        admin_login = await client.post(
            f"{gateway_url}/api/auth/login",
            json={"email": "admin@bookverse.vn", "password": "admin123"},
        )
        admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
        tr1 = await client.post(
            f"{gateway_url}/api/orders/{order['id']}/transition",
            headers=admin_headers,
            json={"target_status": "SHIPPING"},
        )
        assert tr1.status_code == 200 and tr1.json()["order"]["status"] == "SHIPPING"
        tr2 = await client.post(
            f"{gateway_url}/api/orders/{order['id']}/transition",
            headers=admin_headers,
            json={"target_status": "DELIVERED"},
        )
        assert tr2.status_code == 200 and tr2.json()["order"]["status"] == "DELIVERED"
        bad_tr = await client.post(
            f"{gateway_url}/api/orders/{order['id']}/transition",
            headers=admin_headers,
            json={"target_status": "CANCELLED"},
        )
        assert bad_tr.status_code == 400
        print("[PASS] E2E Admin State Pattern: PAID -> SHIPPING -> DELIVERED (blocked DELIVERED -> CANCELLED)")


def main():
    print("=== 1. Unit Tests: Design Patterns ===")
    test_singleton_pattern()
    test_decorator_pattern()
    test_builder_and_discount_strategy()
    test_payment_factory_strategy_and_adapter()
    test_state_pattern()
    test_observer_and_template_method()
    asyncio.run(test_circuit_breaker_pattern())

    if "--e2e" in sys.argv:
        print("\n=== 2. Live End-to-End Microservices Tests ===")
        asyncio.run(test_live_e2e_microservices())

    print("\nALL TESTS PASSED!")


if __name__ == "__main__":
    main()
