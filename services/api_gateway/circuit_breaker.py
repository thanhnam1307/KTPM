"""
Circuit Breaker Pattern for resilient inter-service communication in API Gateway.
States:
  - CLOSED: Normal traffic flows through. Failures increment counter.
  - OPEN: Fast-fail immediately after reaching failure_threshold; protects struggling downstream service.
  - HALF_OPEN: After recovery_timeout seconds, allows a probe request; success closes circuit, failure re-opens it.
"""

import time
from typing import Any, Callable, Coroutine, Dict


class CircuitBreakerOpenError(Exception):
    def __init__(self, service_name: str, retry_after: float):
        self.service_name = service_name
        self.retry_after = retry_after
        super().__init__(
            f"Circuit Breaker cho '{service_name}' đang OPEN (bảo vệ hệ thống). Thử lại sau {retry_after:.1f}s."
        )


class CircuitBreaker:
    def __init__(self, service_name: str, failure_threshold: int = 3, recovery_timeout: float = 15.0):
        self.service_name = service_name
        self.failure_threshold = failure_threshold
        self.recovery_timeout = recovery_timeout
        self.state = "CLOSED"
        self.failure_count = 0
        self.last_failure_time = 0.0
        self.total_calls = 0
        self.total_failures = 0

    def _refresh_state(self) -> None:
        if self.state == "OPEN":
            elapsed = time.time() - self.last_failure_time
            if elapsed >= self.recovery_timeout:
                self.state = "HALF_OPEN"

    async def call(self, coro_factory: Callable[[], Coroutine[Any, Any, Any]]) -> Any:
        self._refresh_state()
        if self.state == "OPEN":
            retry_after = max(0.0, self.recovery_timeout - (time.time() - self.last_failure_time))
            raise CircuitBreakerOpenError(self.service_name, retry_after)

        self.total_calls += 1
        try:
            result = await coro_factory()
            self._on_success()
            return result
        except Exception:
            self._on_failure()
            raise

    def _on_success(self) -> None:
        self.failure_count = 0
        self.state = "CLOSED"

    def _on_failure(self) -> None:
        self.failure_count += 1
        self.total_failures += 1
        self.last_failure_time = time.time()
        if self.state == "HALF_OPEN" or self.failure_count >= self.failure_threshold:
            self.state = "OPEN"

    def snapshot(self) -> Dict[str, Any]:
        self._refresh_state()
        return {
            "service": self.service_name,
            "state": self.state,
            "failure_count": self.failure_count,
            "failure_threshold": self.failure_threshold,
            "total_calls": self.total_calls,
            "total_failures": self.total_failures,
        }
