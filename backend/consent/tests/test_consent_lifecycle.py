"""Tests for onboarding, notice immutability, legal basis enforcement, and consent lifecycle."""
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from consent.models import ConsentEvent, ConsentRecord, NoticeVersion


class ConsentLifecycleTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo")

    def test_self_service_onboarding_and_notice_immutability(self):
        client = APIClient()
        resp = client.post(
            "/api/v1/onboarding/",
            {
                "company_name": "FinVerify Labs",
                "industry": "FinTech",
                "domain": "finverify.example",
                "dpo_name": "Ritu Sen",
                "dpo_email": "dpo@finverify.example",
                "plan": "growth",
                "admin_name": "Ritu Sen",
                "admin_email": "admin@finverify.example",
                "password": "StrongPass!2026",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        data = resp.json()
        self.assertTrue(data["publishable_key"].startswith("pk_live_"))
        self.assertTrue(data["secret_key_once"].startswith("sk_live_"))
        self.assertEqual(data["company"]["is_demo"], False)

        # Published notice v1 cannot be modified or deleted
        notice_id = data["notice_version"]["id"]
        patch_resp = client.patch(
            f"/api/v1/notices/{notice_id}/",
            {"title": "Mutated Title"},
            format="json",
        )
        self.assertEqual(patch_resp.status_code, 400)
        self.assertEqual(client.delete(f"/api/v1/notices/{notice_id}/").status_code, 400)

        # Model-level save also blocks mutation of published notice
        notice = NoticeVersion.objects.get(id=notice_id)
        notice.body = "Tampered body"
        with self.assertRaises(Exception):
            notice.save()

    def test_widget_origin_enforcement_and_grant_withdraw_lifecycle(self):
        client = APIClient()
        # Disallowed origin must be rejected
        bad_origin = client.get(
            "/api/v1/public/widget-config/?key=pk_live_retailmart_demo_key_001",
            HTTP_ORIGIN="https://malicious.example",
        )
        self.assertEqual(bad_origin.status_code, 403)

        # Allowed origin succeeds and exposes legal basis metadata
        ok_origin = client.get(
            "/api/v1/public/widget-config/?key=pk_live_retailmart_demo_key_001",
            HTTP_ORIGIN="http://localhost:3001",
        )
        self.assertEqual(ok_origin.status_code, 200)
        purposes = {p["code"]: p for p in ok_origin.json()["purposes"]}
        self.assertTrue(purposes["marketing_campaigns"]["requires_choice"])
        self.assertFalse(purposes["order_fulfillment"]["requires_choice"])

        # Attempting to submit consent decision on non-consent legal basis fails
        invalid_basis = client.post(
            "/api/v1/public/consents/",
            {
                "external_ref": "CUST-9001",
                "email": "sara@example.com",
                "decisions": [{"purpose_code": "order_fulfillment", "status": "refused"}],
            },
            format="json",
            HTTP_X_CONSENTBRIDGE_KEY="pk_live_retailmart_demo_key_001",
            HTTP_ORIGIN="http://localhost:3001",
        )
        self.assertEqual(invalid_basis.status_code, 400)

        # Grant -> Renew -> Withdraw creates immutable ConsentEvent trail
        grant_resp = client.post(
            "/api/v1/public/consents/",
            {
                "external_ref": "CUST-9001",
                "email": "sara@example.com",
                "full_name": "Sara Ali",
                "decisions": [
                    {"purpose_code": "marketing_campaigns", "status": "granted"},
                    {"purpose_code": "personalized_recommendations", "status": "refused"},
                ],
            },
            format="json",
            HTTP_X_CONSENTBRIDGE_KEY="pk_live_retailmart_demo_key_001",
            HTTP_ORIGIN="http://localhost:3001",
        )
        self.assertEqual(grant_resp.status_code, 201)

        withdraw_resp = client.post(
            "/api/v1/public/consents/",
            {
                "external_ref": "CUST-9001",
                "email": "sara@example.com",
                "decisions": [{"purpose_code": "marketing_campaigns", "status": "withdrawn"}],
            },
            format="json",
            HTTP_X_CONSENTBRIDGE_KEY="pk_live_retailmart_demo_key_001",
            HTTP_ORIGIN="http://localhost:3001",
        )
        self.assertEqual(withdraw_resp.status_code, 201)

        rec = ConsentRecord.objects.get(
            principal__external_ref="CUST-9001",
            purpose__code="marketing_campaigns",
        )
        self.assertEqual(rec.status, "withdrawn")
        events = list(
            ConsentEvent.objects.filter(consent_record=rec)
            .order_by("occurred_at")
            .values_list("event_type", flat=True)
        )
        self.assertEqual(events, ["granted", "withdrawn"])
