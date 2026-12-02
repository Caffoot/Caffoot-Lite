import unittest
from backend.login_throttle import LoginThrottle, MAX_FAILURES, WINDOW_SECONDS

class LoginThrottleTests(unittest.TestCase):
    def test_blocks_after_five_failures_and_recovers(self):
        limiter = LoginThrottle()
        for _ in range(MAX_FAILURES):
            self.assertTrue(limiter.allowed("192.0.2.1", "Admin", now=100))
            limiter.failed("192.0.2.1", "Admin", now=100)
        self.assertFalse(limiter.allowed("192.0.2.1", "admin", now=101))
        self.assertTrue(limiter.allowed("192.0.2.1", "admin", now=101 + WINDOW_SECONDS))

    def test_peer_and_username_scoped(self):
        limiter = LoginThrottle()
        for _ in range(MAX_FAILURES):
            limiter.failed("192.0.2.1", "admin", now=100)
        self.assertTrue(limiter.allowed("192.0.2.2", "admin", now=101))
        self.assertTrue(limiter.allowed("192.0.2.1", "reader", now=101))
        self.assertEqual(limiter.remaining_seconds("192.0.2.1", " ADMIN ", now=101), 899)
        self.assertEqual(limiter.remaining_seconds("192.0.2.2", "admin", now=101), 0)

    def test_remaining_wait_uses_sufficient_rolling_expiries_without_mutating_failures(self):
        limiter = LoginThrottle()
        for timestamp in (100, 160, 220, 280, 340):
            limiter.failed("192.0.2.1", "admin", now=timestamp)
        original = list(limiter._failures[("192.0.2.1", "admin")])
        for timestamp, expected in ((340, 660), (940, 60), (999.5, .5), (1000, 0)):
            self.assertEqual(limiter.remaining_seconds("192.0.2.1", "admin", now=timestamp), expected)
            self.assertEqual(limiter.allowed("192.0.2.1", "admin", now=timestamp), expected == 0)
        self.assertEqual(limiter._failures[("192.0.2.1", "admin")], original)

    def test_more_than_five_in_flight_failures_wait_for_enough_expiries(self):
        limiter = LoginThrottle()
        # Proofs already in flight can finish after another proof reaches the limit.
        for timestamp in (100, 160, 220, 280, 340, 400):
            limiter.failed("192.0.2.1", "admin", now=timestamp)
        self.assertEqual(limiter.remaining_seconds("192.0.2.1", "admin", now=1000), 60)
        self.assertAlmostEqual(limiter.remaining_seconds("192.0.2.1", "admin", now=1059.9), .1)
        self.assertEqual(limiter.remaining_seconds("192.0.2.1", "admin", now=1060), 0)

    def test_success_resets_only_its_identity(self):
        limiter = LoginThrottle()
        for _ in range(MAX_FAILURES):
            limiter.failed("192.0.2.1", "Admin", now=100)
        limiter.succeeded("192.0.2.1", "admin")
        self.assertTrue(limiter.allowed("192.0.2.1", "admin", now=101))

    def test_invalid_peer_rejected(self):
        with self.assertRaises(ValueError):
            LoginThrottle().allowed("", "admin", now=1)

if __name__ == "__main__":
    unittest.main()
