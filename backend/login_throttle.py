"""Bounded in-process peer/identity throttling for authentication and mail requests.

Use trusted peer addresses and normalised identities, never client forwarding
headers. Short email-code failures also have a separate durable account and
challenge budget. Never log passwords or codes."""
import threading
import time

WINDOW_SECONDS = 15 * 60
MAX_FAILURES = 5
MAX_TRACKED = 4096


class LoginThrottle:
    def __init__(self):
        self._failures = {}
        self._lock = threading.Lock()

    def _prune(self, now):
        stale = [key for key, values in self._failures.items()
                 if not values or values[-1] <= now - WINDOW_SECONDS]
        for key in stale:
            del self._failures[key]
        if len(self._failures) >= MAX_TRACKED:
            oldest = min(self._failures, key=lambda key: self._failures[key][-1])
            del self._failures[oldest]

    def allowed(self, peer, username, *, now=None):
        return self.remaining_seconds(peer, username, now=now) == 0

    def remaining_seconds(self, peer, username, *, now=None):
        """Wait until enough counted failures expire to allow another proof."""
        if now is None:
            now = time.monotonic()
        key = self._key(peer, username)
        with self._lock:
            values = sorted(value for value in self._failures.get(key, ())
                            if value > now - WINDOW_SECONDS)
            if len(values) < MAX_FAILURES:
                return 0
            return values[-MAX_FAILURES] + WINDOW_SECONDS - now

    def failed(self, peer, username, *, now=None):
        if now is None:
            now = time.monotonic()
        key = self._key(peer, username)
        with self._lock:
            self._prune(now)
            values = [value for value in self._failures.get(key, ())
                      if value > now - WINDOW_SECONDS]
            values.append(now)
            self._failures[key] = values

    def succeeded(self, peer, username):
        key = self._key(peer, username)
        with self._lock:
            self._failures.pop(key, None)

    @staticmethod
    def _key(peer, username):
        if not isinstance(peer, str) or not peer or not isinstance(username, str):
            raise ValueError("Invalid login throttle identity")
        return (peer, username.strip().casefold())
