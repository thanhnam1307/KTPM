"""
API Gateway (Port 8000).
Design Patterns:
- Facade Pattern: Unified /api/* interface hiding 5 backend microservices + Composite/Aggregator endpoints
- Circuit Breaker Pattern: Protects downstream calls with CLOSED/OPEN/HALF_OPEN state machine
- Chain of Responsibility Pattern: RateLimitHandler -> AuthContextHandler pipeline
"""

import asyncio
import os
from typing import Any, Dict, Optional
import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from services.api_gateway.circuit_breaker import CircuitBreaker, CircuitBreakerOpenError
from services.api_gateway.middleware import GatewayContext, build_gateway_pipeline

SERVICES: Dict[str, str] = {
    "auth": os.getenv("AUTH_SERVICE_URL", "http://127.0.0.1:8001"),
    "book": os.getenv("BOOK_SERVICE_URL", "http://127.0.0.1:8002"),
    "order": os.getenv("ORDER_SERVICE_URL", "http://127.0.0.1:8003"),
    "payment": os.getenv("PAYMENT_SERVICE_URL", "http://127.0.0.1:8004"),
    "notification": os.getenv("NOTIFICATION_SERVICE_URL", "http://127.0.0.1:8005"),
}

breakers: Dict[str, CircuitBreaker] = {
    name: CircuitBreaker(service_name=f"{name}-service", failure_threshold=3, recovery_timeout=15.0)
    for name in SERVICES
}

pipeline = build_gateway_pipeline()

app = FastAPI(title="BookVerse API Gateway", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _run_pipeline(request: Request, require_auth: bool = False, require_admin: bool = False) -> GatewayContext:
    ip = request.client.host if request.client else "127.0.0.1"
    ctx = GatewayContext(request=request, client_ip=ip, require_auth=require_auth, require_admin=require_admin)
    return pipeline.handle(ctx)


async def _forward(
    service_key: str,
    method: str,
    path: str,
    params: Optional[Dict[str, Any]] = None,
    json_body: Optional[Any] = None,
    headers: Optional[Dict[str, str]] = None,
) -> JSONResponse:
    base_url = SERVICES[service_key].rstrip("/")
    breaker = breakers[service_key]
    url = f"{base_url}{path}"

    async def _do_request() -> httpx.Response:
        async with httpx.AsyncClient(timeout=8.0) as client:
            return await client.request(method, url, params=params, json=json_body, headers=headers)

    try:
        resp = await breaker.call(_do_request)
    except CircuitBreakerOpenError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Không thể kết nối tới {service_key}-service ({base_url}): {exc.__class__.__name__}",
        )

    try:
        payload = resp.json()
    except Exception:
        payload = {"raw": resp.text}
    return JSONResponse(status_code=resp.status_code, content=payload)


# ======================== SYSTEM / FACADE AGGREGATOR ========================

@app.get("/health")
def gateway_health():
    return {
        "service": "api-gateway",
        "status": "UP",
        "port": 8000,
        "patterns": [
            "Facade (Unified Entrypoint & Aggregator)",
            "Circuit Breaker (CLOSED / OPEN / HALF_OPEN)",
            "Chain of Responsibility (RateLimit -> AuthContext)",
        ],
    }


@app.get("/api/system/architecture")
async def get_system_architecture():
    """Facade Aggregator: queries all 5 downstream microservices in parallel for live health & pattern telemetry."""

    async def probe(name: str, url: str) -> Dict[str, Any]:
        try:
            async with httpx.AsyncClient(timeout=2.5) as client:
                r = await client.get(f"{url}/health")
                data = r.json()
                data["url"] = url
                data["circuit_breaker"] = breakers[name].snapshot()
                return data
        except Exception:
            return {
                "service": f"{name}-service",
                "status": "DOWN",
                "url": url,
                "database": f"{name}.db",
                "patterns": [],
                "circuit_breaker": breakers[name].snapshot(),
            }

    results = await asyncio.gather(*(probe(k, v) for k, v in SERVICES.items()))
    return {
        "gateway": gateway_health(),
        "services": results,
        "design_patterns_catalog": [
            {"group": "Creational", "pattern": "Singleton", "service": "Auth / Shared", "implementation": "TokenManager, SQLiteConnectionManager"},
            {"group": "Creational", "pattern": "Factory Method", "service": "Payment Service", "implementation": "PaymentStrategyFactory"},
            {"group": "Creational", "pattern": "Builder", "service": "Book & Order Services", "implementation": "BookQueryBuilder, OrderBuilder"},
            {"group": "Structural", "pattern": "Facade", "service": "API Gateway", "implementation": "Unified /api/* & /api/bootstrap Aggregator"},
            {"group": "Structural", "pattern": "Decorator", "service": "Book Service", "implementation": "GiftWrapDecorator, EbookBundleDecorator, SignedEditionDecorator"},
            {"group": "Structural", "pattern": "Adapter", "service": "Payment Service", "implementation": "LegacyBankGatewayAdapter -> LegacyBankWireSDK"},
            {"group": "Behavioral", "pattern": "Strategy", "service": "Order & Payment", "implementation": "DiscountStrategy, PaymentStrategy"},
            {"group": "Behavioral", "pattern": "State", "service": "Order Service", "implementation": "Pending -> Paid -> Shipping -> Delivered / Cancelled"},
            {"group": "Behavioral", "pattern": "Observer", "service": "Notification Service", "implementation": "NotificationEventBus -> Email/SMS/InApp/AuditLog"},
            {"group": "Behavioral", "pattern": "Template Method", "service": "Notification Service", "implementation": "BaseNotificationChannel.send()"},
            {"group": "Behavioral", "pattern": "Chain of Responsibility", "service": "API Gateway", "implementation": "RateLimitHandler -> AuthContextHandler"},
            {"group": "Microservices", "pattern": "Saga Orchestration + Compensation", "service": "Order Service", "implementation": "OrderCheckoutSaga (auto release stock on payment failure)"},
            {"group": "Microservices", "pattern": "Circuit Breaker", "service": "API Gateway", "implementation": "CircuitBreaker (CLOSED/OPEN/HALF_OPEN)"},
            {"group": "Microservices", "pattern": "Database-per-Service & Repository", "service": "All 5 Services", "implementation": "auth.db, books.db, orders.db, payments.db, notifications.db"},
        ],
    }


@app.get("/api/bootstrap")
async def bootstrap_storefront():
    """API Composition (Facade): fetches books, coupons, and payment methods in a single frontend call."""
    async with httpx.AsyncClient(timeout=5.0) as client:
        books_task = client.get(f"{SERVICES['book']}/books")
        coupons_task = client.get(f"{SERVICES['order']}/orders/coupons")
        methods_task = client.get(f"{SERVICES['payment']}/payments/methods")
        books_r, coupons_r, methods_r = await asyncio.gather(
            books_task, coupons_task, methods_task, return_exceptions=True
        )

    books_data = books_r.json() if isinstance(books_r, httpx.Response) and books_r.status_code == 200 else {"books": [], "categories": [], "addons": []}
    coupons_data = coupons_r.json() if isinstance(coupons_r, httpx.Response) and coupons_r.status_code == 200 else {"coupons": []}
    methods_data = methods_r.json() if isinstance(methods_r, httpx.Response) and methods_r.status_code == 200 else {"methods": []}

    return {
        "books": books_data.get("books", []),
        "categories": books_data.get("categories", []),
        "addons": books_data.get("addons", []),
        "coupons": coupons_data.get("coupons", []),
        "payment_methods": methods_data.get("methods", []),
    }


# ======================== AUTH ROUTES ========================

@app.post("/api/auth/register")
async def register(request: Request):
    _run_pipeline(request)
    return await _forward("auth", "POST", "/auth/register", json_body=await request.json())


@app.post("/api/auth/login")
async def login(request: Request):
    _run_pipeline(request)
    return await _forward("auth", "POST", "/auth/login", json_body=await request.json())


@app.get("/api/auth/me")
async def get_me(request: Request):
    _run_pipeline(request, require_auth=True)
    return await _forward("auth", "GET", "/auth/me", headers={"Authorization": request.headers.get("authorization", "")})


@app.put("/api/auth/profile")
async def update_profile(request: Request):
    _run_pipeline(request, require_auth=True)
    return await _forward(
        "auth",
        "PUT",
        "/auth/profile",
        json_body=await request.json(),
        headers={"Authorization": request.headers.get("authorization", "")},
    )


@app.put("/api/auth/password")
async def change_password(request: Request):
    _run_pipeline(request, require_auth=True)
    return await _forward(
        "auth",
        "PUT",
        "/auth/password",
        json_body=await request.json(),
        headers={"Authorization": request.headers.get("authorization", "")},
    )


# ======================== BOOK CATALOG ROUTES ========================

@app.get("/api/books")
async def list_books(request: Request):
    _run_pipeline(request)
    return await _forward("book", "GET", "/books", params=dict(request.query_params))


@app.get("/api/books/{book_id}")
async def get_book(book_id: int, request: Request):
    _run_pipeline(request)
    return await _forward("book", "GET", f"/books/{book_id}")


@app.post("/api/books/quote")
async def quote_book(request: Request):
    _run_pipeline(request)
    return await _forward("book", "POST", "/books/quote", json_body=await request.json())


@app.post("/api/books")
async def create_book(request: Request):
    _run_pipeline(request, require_auth=True, require_admin=True)
    return await _forward("book", "POST", "/books", json_body=await request.json())


@app.put("/api/books/{book_id}")
async def update_book(book_id: int, request: Request):
    _run_pipeline(request, require_auth=True, require_admin=True)
    return await _forward("book", "PUT", f"/books/{book_id}", json_body=await request.json())


@app.delete("/api/books/{book_id}")
async def delete_book(book_id: int, request: Request):
    _run_pipeline(request, require_auth=True, require_admin=True)
    return await _forward("book", "DELETE", f"/books/{book_id}")


# ======================== ORDER & SAGA CHECKOUT ROUTES ========================

@app.get("/api/orders/coupons")
async def get_coupons(request: Request):
    _run_pipeline(request)
    return await _forward("order", "GET", "/orders/coupons")


@app.get("/api/orders/preview-discount")
async def preview_discount(request: Request):
    _run_pipeline(request)
    return await _forward("order", "GET", "/orders/preview-discount", params=dict(request.query_params))


@app.post("/api/orders/checkout")
async def checkout_order(request: Request):
    ctx = _run_pipeline(request, require_auth=True)
    body = await request.json()
    # Inject trusted user identity from Gateway JWT context
    body["user_id"] = ctx.user["user_id"]  # type: ignore
    body.setdefault("customer_name", ctx.user["full_name"])  # type: ignore
    body.setdefault("customer_email", ctx.user["email"])  # type: ignore
    return await _forward("order", "POST", "/orders/checkout", json_body=body)


@app.get("/api/orders")
async def list_orders(request: Request):
    ctx = _run_pipeline(request, require_auth=True)
    params: Dict[str, Any] = {}
    if ctx.user["role"] != "admin":  # type: ignore
        params["user_id"] = ctx.user["user_id"]  # type: ignore
    return await _forward("order", "GET", "/orders", params=params)


@app.post("/api/orders/{order_id}/transition")
async def transition_order(order_id: int, request: Request):
    _run_pipeline(request, require_auth=True, require_admin=True)
    return await _forward("order", "POST", f"/orders/{order_id}/transition", json_body=await request.json())


# ======================== PAYMENT ROUTES ========================

@app.get("/api/payments/methods")
async def get_payment_methods(request: Request):
    _run_pipeline(request)
    return await _forward("payment", "GET", "/payments/methods")


@app.get("/api/payments")
async def list_payments(request: Request):
    ctx = _run_pipeline(request, require_auth=True)
    params: Dict[str, Any] = {}
    if ctx.user["role"] != "admin":  # type: ignore
        params["user_id"] = ctx.user["user_id"]  # type: ignore
    return await _forward("payment", "GET", "/payments", params=params)


# ======================== NOTIFICATION ROUTES ========================

@app.get("/api/notifications")
async def list_notifications(request: Request):
    ctx = _run_pipeline(request, require_auth=True)
    params: Dict[str, Any] = {}
    if ctx.user["role"] != "admin":  # type: ignore
        params["user_id"] = ctx.user["user_id"]  # type: ignore
    return await _forward("notification", "GET", "/notifications", params=params)


@app.post("/api/notifications/read-all")
async def mark_all_read(request: Request):
    ctx = _run_pipeline(request, require_auth=True)
    return await _forward("notification", "POST", "/notifications/read-all", params={"user_id": ctx.user["user_id"]})  # type: ignore
