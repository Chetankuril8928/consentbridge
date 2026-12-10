"""Seed idempotent demo tenants, notices, principals, consent logs, and staff users."""
import os
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from consent.models import (
    ApiKey,
    AuditLog,
    Company,
    ConsentEvent,
    ConsentRecord,
    DataPrincipal,
    NoticeVersion,
    Purpose,
    User,
    WebhookDelivery,
    WebhookEndpoint,
)
from consent.webhooks import sign_webhook_payload

DEMO_PASSWORD = "DemoPassword!2026"


def _demo_allowed_origins() -> list[str]:
    origins = [
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    if getattr(settings, "PUBLIC_APP_URL", ""):
        origins.append(settings.PUBLIC_APP_URL)
    for host_var in ("RAILWAY_PUBLIC_DOMAIN", "RENDER_EXTERNAL_HOSTNAME"):
        host = os.environ.get(host_var, "").strip()
        if host:
            origins.append(f"https://{host}")
    return list(dict.fromkeys(origins))


class Command(BaseCommand):
    help = "Seed ConsentBridge demo companies (RetailMart, MediCare Plus, EduSmart) and Super Admin."

    @transaction.atomic
    def handle(self, *args, **options):
        if not User.objects.filter(email="superadmin@consentbridge.io").exists():
            User.objects.create_superuser(
                email="superadmin@consentbridge.io",
                full_name="Platform Super Admin",
                password=DEMO_PASSWORD,
            )

        self._seed_retailmart()
        self._seed_medicare()
        self._seed_edusmart()
        self.stdout.write(self.style.SUCCESS("ConsentBridge demo data seeded successfully."))

    def _seed_retailmart(self):
        company, created = Company.objects.get_or_create(
            slug="retailmart",
            defaults={
                "name": "RetailMart",
                "industry": "E-commerce",
                "domain": "http://localhost:3001",
                "dpo_name": "Kavita Nair",
                "dpo_email": "privacy@retailmart.demo",
                "plan": "growth",
                "status": "active",
                "is_demo": True,
            },
        )
        if not created:
            return

        admin = User.objects.create_user(
            email="admin@retailmart.demo",
            full_name="Arjun Mehta",
            password=DEMO_PASSWORD,
            company=company,
            role="admin",
        )
        User.objects.create_user(
            email="compliance@retailmart.demo",
            full_name="Priya Kapoor",
            password=DEMO_PASSWORD,
            company=company,
            role="compliance_manager",
        )
        User.objects.create_user(
            email="viewer@retailmart.demo",
            full_name="Devika Rao",
            password=DEMO_PASSWORD,
            company=company,
            role="viewer",
        )

        ApiKey.generate_key(
            company=company,
            name="RetailMart Storefront Widget Key",
            key_type="publishable",
            allowed_origins=_demo_allowed_origins(),
            created_by=admin,
            raw_override="pk_live_retailmart_demo_key_001",
        )
        ApiKey.generate_key(
            company=company,
            name="RetailMart Backend Server Key",
            key_type="secret",
            created_by=admin,
            raw_override="sk_live_retailmart_demo_secret_001",
        )

        p_order = Purpose.objects.create(
            company=company,
            code="order_fulfillment",
            title="Order Fulfillment & Shipping",
            description="Processing order items, billing confirmation, and courier delivery updates.",
            data_categories=["Full Name", "Shipping Address", "Order Items", "Phone"],
            legal_basis="contract",
            retention_days=730,
        )
        p_fraud = Purpose.objects.create(
            company=company,
            code="fraud_and_tax_compliance",
            title="Fraud Prevention & Tax Invoicing",
            description="Statutory tax record retention and payment fraud screening required by law.",
            data_categories=["Invoice ID", "Tax Region", "IP Risk Signal"],
            legal_basis="legal_obligation",
            retention_days=1825,
        )
        p_rec = Purpose.objects.create(
            company=company,
            code="personalized_recommendations",
            title="Personalized Storefront Recommendations",
            description="Tailoring product suggestions and recently viewed collections on RetailMart.",
            data_categories=["Browsing History", "Cart Preferences"],
            legal_basis="consent",
            retention_days=180,
        )
        p_mkt = Purpose.objects.create(
            company=company,
            code="marketing_campaigns",
            title="Promotional Offers & Seasonal Emails",
            description="Sending discount notifications, restock alerts, and loyalty campaign emails.",
            data_categories=["Email", "Name", "Segment Tag"],
            legal_basis="consent",
            retention_days=365,
        )

        v1 = NoticeVersion.objects.create(
            company=company,
            title="RetailMart Customer Privacy Notice",
            version_number=1,
            summary="Initial storefront notice covering order delivery and email promotions.",
            body="RetailMart processes personal data strictly for the purposes stated below.",
        )
        v1.purposes.set([p_order, p_mkt])
        v1.publish(actor=admin)

        v2 = NoticeVersion.objects.create(
            company=company,
            title="RetailMart Customer Privacy Notice",
            version_number=2,
            summary="Updated notice separating personalized recommendations from promotional emails.",
            body=(
                "RetailMart collects only the data necessary for each stated purpose. "
                "Contractual and legal-obligation purposes are shown for transparency; "
                "optional personalization and marketing require your explicit consent."
            ),
        )
        v2.purposes.set([p_order, p_fraud, p_rec, p_mkt])
        v2.publish(actor=admin)

        principals = [
            ("CUST-1001", "ananya.sharma@example.demo", "Ananya Sharma", "granted", "granted"),
            ("CUST-1002", "rohan.verma@example.demo", "Rohan Verma", "granted", "refused"),
            ("CUST-1003", "meera.iyer@example.demo", "Meera Iyer", "withdrawn", "refused"),
            ("CUST-1004", "kabir.singh@example.demo", "Kabir Singh", "granted", "granted"),
        ]
        now = timezone.now()
        for idx, (ref, email, full_name, rec_status, mkt_status) in enumerate(principals):
            principal = DataPrincipal.objects.create(
                company=company,
                external_ref=ref,
                email=email,
                full_name=full_name,
            )
            for purpose, decision in [(p_rec, rec_status), (p_mkt, mkt_status)]:
                rec = ConsentRecord.objects.create(
                    company=company,
                    principal=principal,
                    purpose=purpose,
                    notice_version=v2,
                    status=decision,
                    legal_basis="consent",
                    source="widget",
                    ip_address="203.0.113.10",
                )
                ev = ConsentEvent.objects.create(
                    company=company,
                    consent_record=rec,
                    principal=principal,
                    purpose=purpose,
                    notice_version=v2,
                    event_type=decision,
                    source="widget",
                    metadata={"demo": True},
                )
                ConsentEvent.objects.filter(pk=ev.pk).update(occurred_at=now - timedelta(days=idx * 2))

        endpoint = WebhookEndpoint.objects.create(
            company=company,
            url="https://hooks.retailmart.demo/consentbridge",
            description="CRM & Email Marketing Sync",
            events=["consent.granted", "consent.refused", "consent.withdrawn"],
            signing_secret=WebhookEndpoint.generate_signing_secret(),
            is_active=True,
        )
        sample_payload = {
            "event": "consent.withdrawn",
            "company": {"slug": "retailmart", "is_demo": True},
            "principal": {"external_ref": "CUST-1003"},
            "purpose": {"code": "personalized_recommendations"},
        }
        WebhookDelivery.objects.create(
            company=company,
            endpoint=endpoint,
            event_type="consent.withdrawn",
            payload=sample_payload,
            signature=sign_webhook_payload(endpoint.signing_secret, int(now.timestamp()), b"{}"),
            status="delivered",
            attempt_count=1,
            response_status=200,
            response_body='{"received": true}',
            delivered_at=now - timedelta(hours=3),
        )
        AuditLog.objects.create(
            company=company,
            actor_user=admin,
            actor_label=admin.email,
            action="notice.published",
            target_type="NoticeVersion",
            target_id=str(v2.id),
            details={"version_number": 2, "demo": True},
        )

    def _seed_medicare(self):
        company, created = Company.objects.get_or_create(
            slug="medicare-plus",
            defaults={
                "name": "MediCare Plus",
                "industry": "Healthcare",
                "domain": "https://portal.medicareplus.demo",
                "dpo_name": "Dr. Sameer Joshi",
                "dpo_email": "dpo@medicareplus.demo",
                "plan": "enterprise",
                "status": "active",
                "is_demo": True,
            },
        )
        if not created:
            return

        admin = User.objects.create_user(
            email="admin@medicareplus.demo",
            full_name="Dr. Sameer Joshi",
            password=DEMO_PASSWORD,
            company=company,
            role="admin",
        )
        ApiKey.generate_key(
            company=company,
            name="MediCare Patient Portal Key",
            key_type="publishable",
            allowed_origins=["http://localhost:3000", "http://localhost:3001"],
            created_by=admin,
            raw_override="pk_live_medicare_demo_key_001",
        )
        ApiKey.generate_key(
            company=company,
            name="MediCare EHR Server Key",
            key_type="secret",
            created_by=admin,
            raw_override="sk_live_medicare_demo_secret_001",
        )

        p_care = Purpose.objects.create(
            company=company,
            code="clinical_care_records",
            title="Clinical Care & Diagnostic Records",
            description="Maintaining mandatory treatment records under applicable healthcare regulations.",
            data_categories=["Patient ID", "Consultation Notes", "Lab Reports"],
            legal_basis="legal_obligation",
            retention_days=3650,
        )
        p_rem = Purpose.objects.create(
            company=company,
            code="telehealth_reminders",
            title="SMS & WhatsApp Appointment Reminders",
            description="Optional appointment reminder alerts prior to scheduled clinic visits.",
            data_categories=["Phone Number", "Appointment Time"],
            legal_basis="consent",
            retention_days=365,
        )
        p_res = Purpose.objects.create(
            company=company,
            code="wellness_research",
            title="Anonymized Clinical Outcomes Research",
            description="Optional participation in longitudinal wellness outcome studies.",
            data_categories=["Age Bracket", "Outcome Metrics"],
            legal_basis="consent",
            retention_days=730,
        )

        notice = NoticeVersion.objects.create(
            company=company,
            title="MediCare Plus Patient Privacy Notice",
            version_number=1,
            summary="Patient notice covering statutory clinical records and optional telehealth reminders.",
            body="Your clinical care is never conditioned on optional research or reminder consents.",
        )
        notice.purposes.set([p_care, p_rem, p_res])
        notice.publish(actor=admin)

        patient = DataPrincipal.objects.create(
            company=company,
            external_ref="PAT-8821",
            email="asha.menon@example.demo",
            full_name="Asha Menon",
        )
        for purpose, decision in [(p_rem, "granted"), (p_res, "refused")]:
            rec = ConsentRecord.objects.create(
                company=company,
                principal=patient,
                purpose=purpose,
                notice_version=notice,
                status=decision,
                legal_basis="consent",
                source="portal",
            )
            ConsentEvent.objects.create(
                company=company,
                consent_record=rec,
                principal=patient,
                purpose=purpose,
                notice_version=notice,
                event_type=decision,
                source="portal",
            )

        AuditLog.objects.create(
            company=company,
            actor_user=admin,
            actor_label=admin.email,
            action="notice.published",
            target_type="NoticeVersion",
            target_id=str(notice.id),
            details={"version_number": 1, "demo": True},
        )

    def _seed_edusmart(self):
        company, created = Company.objects.get_or_create(
            slug="edusmart",
            defaults={
                "name": "EduSmart",
                "industry": "Education",
                "domain": "https://learn.edusmart.demo",
                "dpo_name": "Neha Kulkarni",
                "dpo_email": "privacy@edusmart.demo",
                "plan": "starter",
                "status": "active",
                "is_demo": True,
            },
        )
        if not created:
            return

        admin = User.objects.create_user(
            email="admin@edusmart.demo",
            full_name="Neha Kulkarni",
            password=DEMO_PASSWORD,
            company=company,
            role="admin",
        )
        ApiKey.generate_key(
            company=company,
            name="EduSmart Campus Widget Key",
            key_type="publishable",
            allowed_origins=["http://localhost:3000", "http://localhost:3001"],
            created_by=admin,
            raw_override="pk_live_edusmart_demo_key_001",
        )
        ApiKey.generate_key(
            company=company,
            name="EduSmart LMS Server Key",
            key_type="secret",
            created_by=admin,
            raw_override="sk_live_edusmart_demo_secret_001",
        )

        p_enroll = Purpose.objects.create(
            company=company,
            code="enrollment_administration",
            title="Course Enrollment & Certification",
            description="Delivering enrolled courses, assessments, and completion certificates.",
            data_categories=["Student ID", "Course Progress", "Certificates"],
            legal_basis="contract",
            retention_days=1095,
        )
        p_learn = Purpose.objects.create(
            company=company,
            code="adaptive_study_analytics",
            title="Adaptive Study Pace Recommendations",
            description="Optional learning analytics used to suggest study schedules and quizzes.",
            data_categories=["Quiz Scores", "Time on Task"],
            legal_basis="consent",
            retention_days=365,
        )
        p_alumni = Purpose.objects.create(
            company=company,
            code="career_and_alumni_digest",
            title="Career Events & Alumni Digest",
            description="Optional notifications about webinars, scholarships, and career fairs.",
            data_categories=["Email", "Program Track"],
            legal_basis="consent",
            retention_days=365,
        )

        notice = NoticeVersion.objects.create(
            company=company,
            title="EduSmart Learner Privacy Notice",
            version_number=1,
            summary="Notice describing course administration and optional learning analytics.",
            body="EduSmart separates core course delivery from optional adaptive analytics and digests.",
        )
        notice.purposes.set([p_enroll, p_learn, p_alumni])
        notice.publish(actor=admin)

        student = DataPrincipal.objects.create(
            company=company,
            external_ref="STU-4409",
            email="vikram.das@example.demo",
            full_name="Vikram Das",
        )
        for purpose, decision in [(p_learn, "granted"), (p_alumni, "granted")]:
            rec = ConsentRecord.objects.create(
                company=company,
                principal=student,
                purpose=purpose,
                notice_version=notice,
                status=decision,
                legal_basis="consent",
                source="widget",
            )
            ConsentEvent.objects.create(
                company=company,
                consent_record=rec,
                principal=student,
                purpose=purpose,
                notice_version=notice,
                event_type=decision,
                source="widget",
            )

        AuditLog.objects.create(
            company=company,
            actor_user=admin,
            actor_label=admin.email,
            action="notice.published",
            target_type="NoticeVersion",
            target_id=str(notice.id),
            details={"version_number": 1, "demo": True},
        )
