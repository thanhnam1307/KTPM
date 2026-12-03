"""
Payment Microservice (Port 8004).
Design Patterns:
- Strategy Pattern: VNPayQRStrategy, MoMoWalletStrategy, CreditCardStrategy, CODStrategy
- Factory Method Pattern: PaymentStrategyFactory
- Adapter Pattern: LegacyBankGatewayAdapter wrapping LegacyBankWireSDK
- Repository Pattern: SQLitePaymentRepository
"""

import os
from typing import Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from services.payment_service.factory import PaymentStrategyFactory
from services.payment_service.models import PaymentRequest, RefundRequest
from services.payment_service.repository import SQLitePaymentRepository

DB_PATH = os.getenv("PAYMENT_DB_PATH", os.path.join("data", "payments.db"))

app = FastAPI(title="BookVerse Payment Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

payment_repo = SQLitePaymentRepository(DB_PATH)


@app.get("/health")
def health():
    return {
        "service": "payment-service",
        "status": "UP",
        "port": 8004,
        "database": os.path.basename(DB_PATH),
        "patterns": [
            "Strategy (VNPay, MoMo, CreditCard, COD)",
            "Factory Method (PaymentStrategyFactory)",
            "Adapter (LegacyBankGatewayAdapter)",
            "Repository (SQLitePaymentRepository)",
        ],
    }


@app.get("/payments/methods")
def get_payment_methods():
    return {"methods": PaymentStrategyFactory.list_methods()}


@app.post("/payments/process")
def process_payment(req: PaymentRequest):
    try:
        strategy = PaymentStrategyFactory.create(req.method)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    result = strategy.pay(
        order_id=req.order_id,
        amount=req.amount,
        simulate_failure=req.simulate_failure,
        account_ref=req.account_ref,
    )

    record = payment_repo.create(
        {
            "order_id": req.order_id,
            "user_id": req.user_id,
            "amount": req.amount,
            "fee": result.fee,
            "method": req.method.lower(),
            "provider": result.provider,
            "transaction_ref": result.transaction_ref,
            "status": "SUCCESS" if result.success else "FAILED",
            "message": result.message,
            "pattern_info": result.pattern_info,
        }
    )

    if not result.success:
        raise HTTPException(
            status_code=402,
            detail={
                "message": result.message,
                "payment": record,
            },
        )
    return {"payment": record}


@app.post("/payments/refund/{order_id}")
def refund_payment(order_id: int, req: RefundRequest):
    refunded = payment_repo.mark_refunded(order_id, req.reason)
    if not refunded:
        return {"refunded": False, "message": "Không tìm thấy giao dịch thành công cần hoàn tiền."}
    return {"refunded": True, "payment": refunded}


@app.get("/payments")
def list_payments(user_id: Optional[int] = Query(default=None)):
    return {"payments": payment_repo.list_all(user_id=user_id)}


@app.get("/payments/order/{order_id}")
def get_order_payments(order_id: int):
    return {"payments": payment_repo.get_by_order(order_id)}
