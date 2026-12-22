import os
import threading
import time
from typing import Any


def _read_bounded_int(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = os.getenv(name, str(default))
    try:
        value = int(raw)
        return max(minimum, min(maximum, value))
    except ValueError:
        return default


class TTLCache:
    """Thread-safe, bounded in-memory TTL cache with max-age stale fallback."""

    def __init__(
        self,
        default_ttl: int = 300,
        max_entries: int = 256,
        max_stale_age: int | None = None,
    ) -> None:
        self.default_ttl = max(10, min(3600, default_ttl))
        self.max_entries = max(16, min(1024, max_entries))
        self.max_stale_age = (
            max(self.default_ttl * 3, 900) if max_stale_age is None else max(0, max_stale_age)
        )
        self._lock = threading.RLock()
        self._store: dict[str, tuple[float, Any]] = {}

    def get(self, key: str) -> Any | None:
        """Return cached value if present and not expired, otherwise None."""
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now >= expires_at:
                return None
            return value

    def get_stale(self, key: str) -> Any | None:
        """Return cached value only if within max_stale_age; otherwise evict and return None."""
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now > expires_at + self.max_stale_age:
                self._store.pop(key, None)
                return None
            return value

    def set(self, key: str, value: Any, ttl: int | None = None) -> None:
        """Store a value with a bounded relative TTL in seconds."""
        effective_ttl = self.default_ttl if ttl is None else max(0, min(3600, ttl))
        expires_at = time.monotonic() + effective_ttl
        with self._lock:
            if key not in self._store and len(self._store) >= self.max_entries:
                self._evict_locked()
            self._store[key] = (expires_at, value)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()

    def size(self) -> int:
        now = time.monotonic()
        with self._lock:
            return sum(1 for expires_at, _ in self._store.values() if now < expires_at)

    def _evict_locked(self) -> None:
        now = time.monotonic()
        expired_keys = [k for k, (expires_at, _) in self._store.items() if now >= expires_at]
        for k in expired_keys:
            self._store.pop(k, None)

        if len(self._store) >= self.max_entries:
            # Remove the entry closest to expiring (or oldest stale entry).
            oldest_key = min(self._store.items(), key=lambda item: item[1][0])[0]
            self._store.pop(oldest_key, None)


market_cache = TTLCache(
    default_ttl=_read_bounded_int("CACHE_TTL_SECONDS", 300, 10, 3600),
    max_entries=_read_bounded_int("CACHE_MAX_ENTRIES", 256, 16, 1024),
)

news_article_cache = TTLCache(
    default_ttl=1800,
    max_entries=1024,
    max_stale_age=7200,
)
