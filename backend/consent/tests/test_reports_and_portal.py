"""Tests for server-side PDF/CSV reports and Data Principal magic-link portal."""
import re
from django.core import mail
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from consent.models import ConsentEvent, ContactInquiry, ConsentRecord


class ReportsAndPortalTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo")

    def test_pdf_and_csv_report_generation(self):
        client = APIClient()
        client.login(email="admin@retailmart.demo", password="DemoPassword!2026")
        pdf_resp = client.get("/api/v1/reports/consents.pdf")
        self.assertEqual(pdf_resp.status_code, 200)
        self.assertEqual(pdf_resp["Content-Type"], "application/pdf")
        self.assertTrue(pdf_resp.content.startswith(b"%PDF-"))

        csv_resp = client.get("/api/v1/reports/consents.csv")
        self.assertEqual(csv_resp.status_code, 200)
        self.assertIn("CUST-1001", csv_resp.content.decode("utf-8"))

    def test_data_principal_magic_link_and_self_service_withdrawal(self):
        mail.outbox.clear()
        client = APIClient()
        req = client.post(
            "/api/v1/portal/magic-link/",
            {"company_slug": "retailmart", "email": "ananya.sharma@example.demo"},
            format="json",
        )
        self.assertEqual(req.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)

        match = re.search(r"token=([A-Za-z0-9_\-]+)", mail.outbox[0].body)
        self.assertIsNotNone(match)
        token = match.group(1)

        # First verification succeeds
        verify = client.post("/api/v1/portal/verify/", {"token": token}, format="json")
        self.assertEqual(verify.status_code, 200)
        self.assertEqual(verify.json()["principal"]["external_ref"], "CUST-1001")

        # Token is one-time use
        replay = client.post("/api/v1/portal/verify/", {"token": token}, format="json")
        self.assertEqual(replay.status_code, 400)

        # Principal inspects own records & withdraws marketing consent
        consents = client.get("/api/v1/portal/consents/")
        self.assertEqual(consents.status_code, 200)
        self.assertEqual(consents.json()["company"]["is_demo"], True)

        update = client.post(
            "/api/v1/portal/consents/update/",
            {"decisions": [{"purpose_code": "marketing_campaigns", "status": "withdrawn"}]},
            format="json",
        )
        self.assertEqual(update.status_code, 200)

        rec = ConsentRecord.objects.get(
            principal__external_ref="CUST-1001",
            purpose__code="marketing_campaigns",
        )
        self.assertEqual(rec.status, "withdrawn")
        self.assertEqual(rec.source, "portal")
        latest_ev = ConsentEvent.objects.filter(consent_record=rec).first()
        self.assertEqual(latest_ev.event_type, "withdrawn")
        self.assertEqual(latest_ev.source, "portal")

    def test_public_contact_inquiry_submission(self):
        resp = self.client.post(
            "/api/v1/public/contact/",
            {
                "name": "Aarav Nair",
                "email": "aarav@company.com",
                "organization": "Acme Retail Pvt Ltd",
                "topic": "Product Walkthrough",
                "message": "Interested in deploying ConsentBridge.",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(ContactInquiry.objects.count(), 1)
        inquiry = ContactInquiry.objects.first()
        self.assertEqual(inquiry.organization, "Acme Retail Pvt Ltd")
        self.assertEqual(str(inquiry.id), resp.json()["id"])

    def test_password_reset_request_and_confirm(self):
        # Unknown email still returns 200 to prevent enumeration
        unknown_resp = self.client.post(
            "/api/v1/auth/password-reset/",
            {"email": "nonexistent@example.com"},
            format="json",
        )
        self.assertEqual(unknown_resp.status_code, 200)

        # Known user receives email with uid & token
        req_resp = self.client.post(
            "/api/v1/auth/password-reset/",
            {"email": "admin@retailmart.demo"},
            format="json",
        )
        self.assertEqual(req_resp.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        body = mail.outbox[0].body
        uid = body.split("uid=")[1].split("&token=")[0]
        token = body.split("token=")[1].splitlines()[0].strip()

        confirm_resp = self.client.post(
            "/api/v1/auth/password-reset/confirm/",
            {"uid": uid, "token": token, "new_password": "NewStrongPassword!2026"},
            format="json",
        )
        self.assertEqual(confirm_resp.status_code, 200)

        # New password works for login
        login_resp = self.client.post(
            "/api/v1/auth/login/",
            {"email": "admin@retailmart.demo", "password": "NewStrongPassword!2026"},
            format="json",
        )
        self.assertEqual(login_resp.status_code, 200)
