import os
import threading
import time
from typing import Any


def _read_default_ttl() -> int:
    raw = os.getenv("CACHE_TTL_SECONDS", "300")
    try:
        ttl = int(raw)
        return max(ttl, 10)
    except ValueError:
        return 300


class TTLCache:
    """Thread-safe in-memory TTL cache with stale fallback support."""

    def __init__(self, default_ttl: int = 300, max_entries: int = 256) -> None:
        self.default_ttl = default_ttl
        self.max_entries = max_entries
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
        """Return cached value even if expired (for transient upstream fallbacks)."""
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            return entry[1]

    def set(self, key: str, value: Any, ttl: int | None = None) -> None:
        """Store a value with a relative TTL in seconds."""
        effective_ttl = self.default_ttl if ttl is None else ttl
        expires_at = time.monotonic() + max(effective_ttl, 0)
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


market_cache = TTLCache(default_ttl=_read_default_ttl(), max_entries=256)
