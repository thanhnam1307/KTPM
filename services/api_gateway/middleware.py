"""
Chain of Responsibility Pattern for API Gateway Request Pipeline:
  RequestContext -> RateLimitHandler -> AuthVerificationHandler -> RouteHandler
Each handler either handles/rejects the request or delegates cleanly to the next link.
"""

import time
from abc import ABC, abstractmethod
from collections import defaultdict, deque
from dataclasses import dataclass, field
from typing import Any, Deque, Dict, Optional
from fastapi import HTTPException, Request

from shared.security import TokenManager


@dataclass
class GatewayContext:
    request: Request
    client_ip: str
    require_auth: bool = False
    require_admin: bool = False
    user: Optional[Dict[str, Any]] = None
    trace: list = field(default_factory=list)


class RequestHandler(ABC):
    def __init__(self) -> None:
        self._next: Optional["RequestHandler"] = None

    def set_next(self, handler: "RequestHandler") -> "RequestHandler":
        self._next = handler
        return handler

    def handle(self, ctx: GatewayContext) -> GatewayContext:
        self._process(ctx)
        if self._next is not None:
            return self._next.handle(ctx)
        return ctx

    @abstractmethod
    def _process(self, ctx: GatewayContext) -> None:
        raise NotImplementedError


class RateLimitHandler(RequestHandler):
    """Simple sliding-window rate limiter per client IP."""

    def __init__(self, max_requests: int = 240, window_seconds: int = 60):
        super().__init__()
        self._max_requests = max_requests
        self._window_seconds = window_seconds
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    def _process(self, ctx: GatewayContext) -> None:
        now = time.time()
        q = self._buckets[ctx.client_ip]
        while q and now - q[0] > self._window_seconds:
            q.popleft()
        if len(q) >= self._max_requests:
            raise HTTPException(status_code=429, detail="Quá nhiều yêu cầu (RateLimitHandler).")
        q.append(now)
        ctx.trace.append("RateLimitHandler:OK")


class AuthContextHandler(RequestHandler):
    """Extracts & validates JWT Bearer token via Singleton TokenManager."""

    def __init__(self) -> None:
        super().__init__()
        self._token_manager = TokenManager()

    def _process(self, ctx: GatewayContext) -> None:
        auth_header = ctx.request.headers.get("authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header.split(" ", 1)[1].strip()
            ctx.user = self._token_manager.verify_token(token)
        if ctx.require_auth and not ctx.user:
            raise HTTPException(status_code=401, detail="Vui lòng đăng nhập để thực hiện thao tác này.")
        if ctx.require_admin and (not ctx.user or ctx.user.get("role") != "admin"):
            raise HTTPException(status_code=403, detail="Chỉ tài khoản Quản trị viên (admin) mới có quyền này.")
        ctx.trace.append(f"AuthContextHandler:{'AUTH' if ctx.user else 'GUEST'}")


def build_gateway_pipeline() -> RequestHandler:
    rate_limiter = RateLimitHandler()
    auth_handler = AuthContextHandler()
    rate_limiter.set_next(auth_handler)
    return rate_limiter
