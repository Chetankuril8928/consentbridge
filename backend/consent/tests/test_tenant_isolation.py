"""Tests proving strict multi-tenant isolation across every API endpoint and role."""
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from consent.models import (
    ApiKey,
    AuditLog,
    Company,
    ConsentEvent,
    ConsentRecord,
    NoticeVersion,
    Purpose,
    User,
    WebhookDelivery,
    WebhookEndpoint,
)


class TenantIsolationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo")
        cls.retailmart = Company.objects.get(slug="retailmart")
        cls.medicare = Company.objects.get(slug="medicare-plus")

        cls.rm_admin_email = "admin@retailmart.demo"
        cls.rm_compliance_email = "compliance@retailmart.demo"
        cls.rm_viewer_email = "viewer@retailmart.demo"
        cls.mc_admin_email = "admin@medicareplus.demo"
        cls.super_email = "superadmin@consentbridge.io"
        cls.password = "DemoPassword!2026"

    def _login(self, email: str) -> APIClient:
        client = APIClient()
        ok = client.login(email=email, password=self.password)
        self.assertTrue(ok, f"Login failed for {email}")
        return client

    def test_list_and_detail_endpoints_isolate_tenants(self):
        client = self._login(self.rm_admin_email)

        mc_purpose = Purpose.objects.filter(company=self.medicare).first()
        mc_notice = NoticeVersion.objects.filter(company=self.medicare).first()
        mc_record = ConsentRecord.objects.filter(company=self.medicare).first()
        mc_event = ConsentEvent.objects.filter(company=self.medicare).first()
        mc_key = ApiKey.objects.filter(company=self.medicare).first()
        mc_user = User.objects.filter(company=self.medicare).first()
        mc_audit = AuditLog.objects.filter(company=self.medicare).first()
        mc_webhook = WebhookEndpoint.objects.create(
            company=self.medicare,
            url="https://hooks.medicareplus.demo/cb",
            events=["consent.granted"],
            signing_secret=WebhookEndpoint.generate_signing_secret(),
        )
        mc_delivery = WebhookDelivery.objects.create(
            company=self.medicare,
            endpoint=mc_webhook,
            event_type="consent.granted",
            payload={"demo": True},
            signature="t=1,v1=abc",
            status="delivered",
        )

        # List endpoints must never include MediCare Plus objects
        list_checks = [
            ("/api/v1/purposes/", str(mc_purpose.id)),
            ("/api/v1/notices/", str(mc_notice.id)),
            ("/api/v1/consents/", str(mc_record.id)),
            ("/api/v1/consent-events/", str(mc_event.id)),
            ("/api/v1/api-keys/", str(mc_key.id)),
            ("/api/v1/webhooks/", str(mc_webhook.id)),
            ("/api/v1/webhook-deliveries/", str(mc_delivery.id)),
            ("/api/v1/team/", str(mc_user.id)),
            ("/api/v1/audit-logs/", str(mc_audit.id)),
        ]
        for url, foreign_id in list_checks:
            resp = client.get(url)
            self.assertEqual(resp.status_code, 200, f"GET {url} failed")
            serialized = str(resp.json())
            self.assertNotIn(foreign_id, serialized, f"Cross-tenant leak on {url}")

        # Direct detail / mutation lookups on foreign IDs must return 404
        detail_urls = [
            f"/api/v1/purposes/{mc_purpose.id}/",
            f"/api/v1/notices/{mc_notice.id}/",
            f"/api/v1/consents/{mc_record.id}/",
            f"/api/v1/consent-events/{mc_event.id}/",
            f"/api/v1/api-keys/{mc_key.id}/",
            f"/api/v1/webhooks/{mc_webhook.id}/",
            f"/api/v1/webhook-deliveries/{mc_delivery.id}/",
            f"/api/v1/team/{mc_user.id}/",
            f"/api/v1/audit-logs/{mc_audit.id}/",
        ]
        for url in detail_urls:
            self.assertEqual(client.get(url).status_code, 404, f"Expected 404 for foreign GET {url}")

        self.assertEqual(
            client.patch(f"/api/v1/purposes/{mc_purpose.id}/", {"title": "Hijacked"}, format="json").status_code,
            404,
        )
        self.assertEqual(
            client.post(f"/api/v1/notices/{mc_notice.id}/publish/").status_code,
            404,
        )
        self.assertEqual(
            client.post(f"/api/v1/webhooks/{mc_webhook.id}/test/").status_code,
            404,
        )

    def test_cannot_attach_foreign_purpose_to_notice(self):
        client = self._login(self.rm_admin_email)
        mc_purpose = Purpose.objects.filter(company=self.medicare).first()
        resp = client.post(
            "/api/v1/notices/",
            {
                "title": "Cross-Tenant Attempt",
                "summary": "Attempt",
                "body": "Body",
                "purpose_ids": [str(mc_purpose.id)],
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_role_boundaries_and_super_admin_separation(self):
        # Company admin blocked from Super Admin endpoints
        rm_admin = self._login(self.rm_admin_email)
        self.assertEqual(rm_admin.get("/api/v1/super-admin/overview/").status_code, 403)
        self.assertEqual(rm_admin.get("/api/v1/super-admin/companies/").status_code, 403)

        # Viewer cannot mutate purposes
        rm_viewer = self._login(self.rm_viewer_email)
        self.assertEqual(rm_viewer.get("/api/v1/purposes/").status_code, 200)
        self.assertEqual(
            rm_viewer.post(
                "/api/v1/purposes/",
                {
                    "code": "unauthorized_purpose",
                    "title": "Unauthorized",
                    "description": "Blocked",
                    "data_categories": ["Email"],
                    "legal_basis": "consent",
                },
                format="json",
            ).status_code,
            403,
        )

        # Compliance manager cannot create API keys or manage team, can create purposes
        rm_compliance = self._login(self.rm_compliance_email)
        self.assertEqual(
            rm_compliance.post(
                "/api/v1/api-keys/",
                {"name": "Forbidden", "key_type": "secret"},
                format="json",
            ).status_code,
            403,
        )
        self.assertEqual(
            rm_compliance.post(
                "/api/v1/purposes/",
                {
                    "code": "sms_alerts",
                    "title": "SMS Order Alerts",
                    "description": "Optional SMS delivery updates",
                    "data_categories": ["Phone"],
                    "legal_basis": "consent",
                },
                format="json",
            ).status_code,
            201,
        )

        # Super Admin can access super-admin endpoints, cannot enter tenant-scoped company endpoints
        super_client = self._login(self.super_email)
        self.assertEqual(super_client.get("/api/v1/super-admin/overview/").status_code, 200)
        self.assertEqual(super_client.get("/api/v1/super-admin/companies/").status_code, 200)
        self.assertEqual(super_client.get("/api/v1/purposes/").status_code, 403)

    def test_reports_and_server_lookup_are_tenant_scoped(self):
        rm_admin = self._login(self.rm_admin_email)
        csv_resp = rm_admin.get("/api/v1/reports/consents.csv")
        self.assertEqual(csv_resp.status_code, 200)
        csv_text = csv_resp.content.decode("utf-8")
        self.assertIn("CUST-1001", csv_text)
        self.assertNotIn("PAT-8821", csv_text)

        # MediCare server key cannot read RetailMart principal CUST-1001
        anon = APIClient()
        lookup = anon.get(
            "/api/v1/public/server/consents/?external_ref=CUST-1001",
            HTTP_AUTHORIZATION="Bearer sk_live_medicare_demo_secret_001",
        )
        self.assertEqual(lookup.status_code, 200)
        self.assertEqual(lookup.json()["records"], [])
