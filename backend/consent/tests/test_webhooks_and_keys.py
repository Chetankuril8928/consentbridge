"""Tests for API key hashing/scoping and HMAC-signed webhook delivery retries."""
import json
from datetime import timedelta
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from consent.models import ApiKey, Company, ConsentEvent, WebhookDelivery, WebhookEndpoint
from consent.webhooks import (
    deliver_webhook,
    enqueue_and_dispatch_consent_webhooks,
    verify_webhook_signature,
)


class WebhooksAndKeysTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo")
        cls.retailmart = Company.objects.get(slug="retailmart")

    def test_secret_key_shown_once_and_never_stored_plaintext(self):
        client = APIClient()
        client.login(email="admin@retailmart.demo", password="DemoPassword!2026")
        create_resp = client.post(
            "/api/v1/api-keys/",
            {"name": "Backend Worker Key", "key_type": "secret"},
            format="json",
        )
        self.assertEqual(create_resp.status_code, 201)
        payload = create_resp.json()
        raw_secret = payload["raw_key_once"]
        self.assertTrue(raw_secret.startswith("sk_live_"))

        # Database never stores raw secret
        db_key = ApiKey.objects.get(id=payload["id"])
        self.assertIsNone(db_key.publishable_key)
        self.assertEqual(db_key.key_hash, ApiKey.hash_raw_key(raw_secret))

        # Listing API keys must not expose raw secret
        list_resp = client.get("/api/v1/api-keys/")
        self.assertNotIn(raw_secret, str(list_resp.json()))

        # Publishable key rejected on server lookup endpoint
        anon = APIClient()
        rejected = anon.get(
            "/api/v1/public/server/consents/?external_ref=CUST-1001",
            HTTP_AUTHORIZATION="Bearer pk_live_retailmart_demo_key_001",
        )
        self.assertEqual(rejected.status_code, 403)

    def test_hmac_webhook_signing_and_retry_backoff(self):
        endpoint = WebhookEndpoint.objects.create(
            company=self.retailmart,
            url="https://receiver.retailmart.demo/events",
            events=["consent.granted"],
            signing_secret=WebhookEndpoint.generate_signing_secret(),
            is_active=True,
        )
        event = ConsentEvent.objects.filter(company=self.retailmart).first()
        captured = {}

        def success_poster(url, body_bytes, headers):
            captured["url"] = url
            captured["body"] = body_bytes
            captured["headers"] = headers
            return 200, "ok"

        deliveries = enqueue_and_dispatch_consent_webhooks(event, http_post=success_poster)
        # Seeded event may be granted/withdrawn; verify direct delivery if needed
        delivery = WebhookDelivery.objects.create(
            company=self.retailmart,
            endpoint=endpoint,
            event_type="consent.granted",
            payload={"event": "consent.granted", "test": True},
            signature="",
            status="pending",
            max_attempts=2,
        )
        deliver_webhook(delivery, http_post=success_poster)
        self.assertEqual(delivery.status, "delivered")
        self.assertTrue(
            verify_webhook_signature(
                endpoint.signing_secret,
                captured["headers"]["X-ConsentBridge-Signature"],
                captured["body"],
            )
        )
        self.assertEqual(json.loads(captured["body"].decode("utf-8"))["event"], "consent.granted")

        # Simulate failures -> retrying -> failed after max_attempts
        def failing_poster(_url, _body, _headers):
            return 503, "Service Unavailable"

        failing_delivery = WebhookDelivery.objects.create(
            company=self.retailmart,
            endpoint=endpoint,
            event_type="consent.granted",
            payload={"event": "consent.granted"},
            signature="",
            status="pending",
            max_attempts=2,
        )
        deliver_webhook(failing_delivery, http_post=failing_poster)
        self.assertEqual(failing_delivery.status, "retrying")
        self.assertIsNotNone(failing_delivery.next_retry_at)

        deliver_webhook(failing_delivery, http_post=failing_poster)
        self.assertEqual(failing_delivery.status, "failed")
        self.assertIsNone(failing_delivery.next_retry_at)

    def test_retry_webhooks_command_processes_due_deliveries(self):
        endpoint = WebhookEndpoint.objects.create(
            company=self.retailmart,
            url="https://receiver.retailmart.demo/retry-test",
            events=["consent.granted"],
            signing_secret=WebhookEndpoint.generate_signing_secret(),
            is_active=True,
        )
        due_delivery = WebhookDelivery.objects.create(
            company=self.retailmart,
            endpoint=endpoint,
            event_type="consent.granted",
            payload={"event": "consent.granted"},
            signature="",
            status="retrying",
            attempt_count=1,
            max_attempts=3,
            next_retry_at=timezone.now() - timedelta(seconds=5),
        )
        with patch("consent.webhooks._default_http_post", return_value=(200, "ok")):
            call_command("retry_webhooks")

        due_delivery.refresh_from_db()
        self.assertEqual(due_delivery.status, "delivered")
        self.assertEqual(due_delivery.attempt_count, 2)
