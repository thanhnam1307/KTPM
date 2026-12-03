"""
Auth & User Microservice (Port 8001).
Design Patterns:
- Singleton Pattern: TokenManager & SQLiteConnectionManager
- Repository Pattern: IUserRepository -> SQLiteUserRepository
"""

import os
import httpx
from fastapi import FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from shared.security import TokenManager, hash_password, verify_password
from services.auth_service.models import (
    AuthResponse,
    ChangePasswordRequest,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    UserResponse,
    VerifyTokenRequest,
)
from services.auth_service.repository import SQLiteUserRepository

DB_PATH = os.getenv("AUTH_DB_PATH", os.path.join("data", "auth.db"))
NOTIFICATION_SERVICE_URL = os.getenv("NOTIFICATION_SERVICE_URL", "http://127.0.0.1:8005")

app = FastAPI(title="BookVerse Auth Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

user_repo = SQLiteUserRepository(DB_PATH)
token_manager = TokenManager()  # Singleton instance


def _to_user_response(user: dict) -> UserResponse:
    return UserResponse(
        id=user["id"],
        email=user["email"],
        full_name=user["full_name"],
        phone=user["phone"],
        address=user.get("address", ""),
        role=user["role"],
        tier=user["tier"],
        created_at=user["created_at"],
    )


async def _publish_welcome_event(user: dict) -> None:
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            await client.post(
                f"{NOTIFICATION_SERVICE_URL}/events",
                json={
                    "event_type": "USER_REGISTERED",
                    "user_id": user["id"],
                    "recipient_email": user["email"],
                    "recipient_phone": user["phone"],
                    "payload": {
                        "full_name": user["full_name"],
                        "message": f"Chào mừng {user['full_name']} đến với BookVerse! Tặng mã BOOK10 giảm 10% cho đơn đầu tiên.",
                    },
                },
            )
    except Exception:
        # Non-blocking event publish
        pass


@app.get("/health")
def health():
    return {
        "service": "auth-service",
        "status": "UP",
        "port": 8001,
        "database": os.path.basename(DB_PATH),
        "patterns": ["Singleton (TokenManager, SQLiteConnectionManager)", "Repository (SQLiteUserRepository)"],
    }


@app.post("/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(req: RegisterRequest):
    if user_repo.get_by_email(req.email):
        raise HTTPException(status_code=409, detail="Email đã tồn tại trong hệ thống.")
    user = user_repo.create(
        email=req.email,
        password_hash=hash_password(req.password),
        full_name=req.full_name,
        phone=req.phone or "0901234567",
        role="customer",
        tier="STANDARD",
    )
    token = token_manager.create_token(user["id"], user["email"], user["full_name"], user["role"])
    await _publish_welcome_event(user)
    return AuthResponse(access_token=token, user=_to_user_response(user))


@app.post("/auth/login", response_model=AuthResponse)
def login(req: LoginRequest):
    user = user_repo.get_by_email(req.email)
    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email hoặc mật khẩu không đúng.")
    token = token_manager.create_token(user["id"], user["email"], user["full_name"], user["role"])
    return AuthResponse(access_token=token, user=_to_user_response(user))


@app.post("/auth/verify")
def verify_token(req: VerifyTokenRequest):
    payload = token_manager.verify_token(req.token)
    if not payload:
        raise HTTPException(status_code=401, detail="Token không hợp lệ hoặc đã hết hạn.")
    user = user_repo.get_by_id(payload["user_id"])
    if not user:
        raise HTTPException(status_code=404, detail="Người dùng không tồn tại.")
    return {"valid": True, "user": _to_user_response(user)}


@app.get("/auth/me", response_model=UserResponse)
def get_me(authorization: str = Header(default="")):
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Thiếu Bearer token.")
    token = authorization.split(" ", 1)[1].strip()
    payload = token_manager.verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Token không hợp lệ.")
    user = user_repo.get_by_id(payload["user_id"])
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.")
    return _to_user_response(user)


@app.put("/auth/profile", response_model=AuthResponse)
def update_profile(req: ProfileUpdateRequest, authorization: str = Header(default="")):
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Thiếu Bearer token.")
    token = authorization.split(" ", 1)[1].strip()
    payload = token_manager.verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Token không hợp lệ.")
    updated = user_repo.update_profile(payload["user_id"], req.full_name, req.phone, req.address)
    if not updated:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.")
    new_token = token_manager.create_token(updated["id"], updated["email"], updated["full_name"], updated["role"])
    return AuthResponse(access_token=new_token, user=_to_user_response(updated))


@app.put("/auth/password")
def change_password(req: ChangePasswordRequest, authorization: str = Header(default="")):
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Thiếu Bearer token.")
    token = authorization.split(" ", 1)[1].strip()
    payload = token_manager.verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Token không hợp lệ.")
    user = user_repo.get_by_id(payload["user_id"])
    if not user or not verify_password(req.current_password, user["password_hash"]):
        raise HTTPException(status_code=400, detail="Mật khẩu hiện tại không đúng.")
    user_repo.update_password(user["id"], hash_password(req.new_password))
    return {"updated": True, "message": "Đổi mật khẩu thành công."}


@app.get("/users")
def list_users():
    return {"users": user_repo.list_all()}


@app.get("/users/{user_id}", response_model=UserResponse)
def get_user(user_id: int):
    user = user_repo.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.")
    return _to_user_response(user)
