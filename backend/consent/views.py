"""REST API views for ConsentBridge."""
from datetime import timedelta
from urllib.parse import urlparse

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Count, Max, Q
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import permissions, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import ReadOnlyModelViewSet

from .models import (
    ApiKey,
    AuditLog,
    Company,
    ConsentEvent,
    ConsentRecord,
    DataPrincipal,
    NoticeVersion,
    PrincipalMagicToken,
    Purpose,
    User,
    WebhookDelivery,
    WebhookEndpoint,
)
from .reports import generate_consent_csv, generate_consent_pdf
from .serializers import (
    ApiKeyCreateSerializer,
    ApiKeySerializer,
    AuditLogSerializer,
    CompanySerializer,
    ConsentEventSerializer,
    ConsentRecordSerializer,
    ContactInquirySerializer,
    NoticeVersionSerializer,
    OnboardingSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    PortalMagicLinkRequestSerializer,
    PortalVerifySerializer,
    PublicConsentSubmitSerializer,
    PurposeSerializer,
    TeamMemberCreateSerializer,
    TeamMemberUpdateSerializer,
    UserSerializer,
    WebhookDeliverySerializer,
    WebhookEndpointSerializer,
)
from .tenancy import (
    IsCompanyAdmin,
    IsCompanyMember,
    IsComplianceOrAdmin,
    IsSuperAdmin,
    TenantAPIView,
    TenantModelViewSet,
    TenantReadOnlyViewSet,
    client_ip_from_request,
    record_audit,
)
from .throttles import AuthRateThrottle, MagicLinkRateThrottle, WidgetRateThrottle
from .webhooks import deliver_webhook, enqueue_and_dispatch_consent_webhooks


def _extract_request_origin(request) -> str | None:
    origin = request.META.get("HTTP_ORIGIN")
    if origin:
        return origin.strip()
    referer = request.META.get("HTTP_REFERER")
    if referer:
        parsed = urlparse(referer)
        if parsed.scheme and parsed.netloc:
            return f"{parsed.scheme}://{parsed.netloc}"
    return None


def _authenticate_public_key(request, allow_secret: bool = True) -> tuple[ApiKey, str]:
    """Authenticate publishable (with Origin check) or secret API key."""
    auth_header = request.META.get("HTTP_AUTHORIZATION", "")
    secret_header = request.META.get("HTTP_X_CONSENTBRIDGE_SECRET", "")
    pub_header = request.META.get("HTTP_X_CONSENTBRIDGE_KEY") or request.query_params.get("key")

    raw_secret = None
    if auth_header.startswith("Bearer "):
        raw_secret = auth_header[len("Bearer "):].strip()
    elif secret_header:
        raw_secret = secret_header.strip()

    if raw_secret:
        if not allow_secret:
            raise PermissionDenied("This endpoint requires a publishable key.")
        if not raw_secret.startswith("sk_"):
            raise PermissionDenied("Invalid secret API key format.")
        key_obj = ApiKey.objects.select_related("company").filter(
            key_hash=ApiKey.hash_raw_key(raw_secret),
            key_type="secret",
            is_active=True,
        ).first()
        if not key_obj or key_obj.company.status == "suspended":
            raise PermissionDenied("Invalid or inactive secret API key.")
        key_obj.last_used_at = timezone.now()
        key_obj.save(update_fields=["last_used_at"])
        return key_obj, "api"

    if pub_header:
        raw_pub = pub_header.strip()
        if not raw_pub.startswith("pk_"):
            raise PermissionDenied("Invalid publishable API key format.")
        key_obj = ApiKey.objects.select_related("company").filter(
            key_hash=ApiKey.hash_raw_key(raw_pub),
            key_type="publishable",
            is_active=True,
        ).first()
        if not key_obj or key_obj.company.status == "suspended":
            raise PermissionDenied("Invalid or inactive publishable API key.")
        origin = _extract_request_origin(request)
        if not key_obj.is_origin_allowed(origin):
            raise PermissionDenied("Request origin is not in allowed_origins for this publishable key.")
        key_obj.last_used_at = timezone.now()
        key_obj.save(update_fields=["last_used_at"])
        return key_obj, "widget"

    raise PermissionDenied("API key credentials are required.")


# ---------------------------------------------------------------------------
# Auth & Session Views
# ---------------------------------------------------------------------------


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfCookieView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        password = request.data.get("password") or ""
        if not email or not password:
            return Response({"detail": "Email and password are required."}, status=status.HTTP_400_BAD_REQUEST)

        user = authenticate(request, email=email, password=password)
        if user is None or not user.is_active:
            return Response({"detail": "Invalid email or password."}, status=status.HTTP_401_UNAUTHORIZED)

        if user.company and user.company.status == "suspended":
            return Response({"detail": "Company account is suspended."}, status=status.HTTP_403_FORBIDDEN)

        login(request, user)
        record_audit(
            company=user.company,
            actor_user=user,
            actor_label=user.email,
            action="auth.login",
            target_type="User",
            target_id=str(user.id),
            request=request,
        )
        return Response({"user": UserSerializer(user).data})


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        if request.user.is_authenticated:
            record_audit(
                company=request.user.company,
                actor_user=request.user,
                actor_label=request.user.email,
                action="auth.logout",
                target_type="User",
                target_id=str(request.user.id),
                request=request,
            )
            logout(request)
        return Response({"detail": "Signed out."})


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({"user": UserSerializer(request.user).data})


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].lower()
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = f"{settings.PUBLIC_APP_URL}/reset-password?uid={uid}&token={token}"
            send_mail(
                subject="Reset your ConsentBridge password",
                message=(
                    f"Hello {user.full_name or user.email},\n\n"
                    "Use the link below to reset your ConsentBridge console password:\n"
                    f"{reset_url}\n\n"
                    "If you did not request this, you can safely ignore this email."
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
            record_audit(
                company=user.company,
                actor_user=user,
                actor_label=user.email,
                action="user.password_reset_requested",
                target_type="User",
                target_id=str(user.id),
                request=request,
            )
        return Response({"detail": "If an active account exists for this email, a password reset link has been sent."})


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        uid = serializer.validated_data["uid"]
        token = serializer.validated_data["token"]
        new_password = serializer.validated_data["new_password"]

        user = None
        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.filter(pk=user_id, is_active=True).first()
        except Exception:  # noqa: BLE001
            user = None

        if not user or not default_token_generator.check_token(user, token):
            return Response(
                {"detail": "Invalid or expired password reset link."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save(update_fields=["password"])
        record_audit(
            company=user.company,
            actor_user=user,
            actor_label=user.email,
            action="user.password_reset_completed",
            target_type="User",
            target_id=str(user.id),
            request=request,
        )
        return Response({"detail": "Password has been reset successfully."})


# ---------------------------------------------------------------------------
# Public Self-Service Company Onboarding
# ---------------------------------------------------------------------------


class OnboardingView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    @transaction.atomic
    def post(self, request):
        serializer = OnboardingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        slug = serializer.build_unique_slug(data["company_name"])
        company = Company.objects.create(
            name=data["company_name"],
            slug=slug,
            industry=data["industry"],
            domain=data["domain"],
            dpo_name=data["dpo_name"],
            dpo_email=data["dpo_email"],
            plan=data["plan"],
            status="active",
            is_demo=False,
        )
        admin_user = User.objects.create_user(
            email=data["admin_email"],
            full_name=data["admin_name"],
            password=data["password"],
            company=company,
            role="admin",
        )

        # Seed starter purposes so the tenant can preview and publish immediately.
        p_essential = Purpose.objects.create(
            company=company,
            code="core_service_delivery",
            title="Core Service Delivery",
            description="Processing required to deliver the product or service requested by the customer.",
            data_categories=["Account Identity", "Session Metadata"],
            legal_basis="contract",
            retention_days=365,
        )
        p_analytics = Purpose.objects.create(
            company=company,
            code="product_analytics",
            title="Product Analytics & Diagnostics",
            description="Optional telemetry to measure feature adoption and reliability.",
            data_categories=["Usage Events", "Device Browser"],
            legal_basis="consent",
            retention_days=180,
        )
        p_marketing = Purpose.objects.create(
            company=company,
            code="product_communications",
            title="Product Updates & Marketing",
            description="Optional updates, release notes, and promotional communications via email.",
            data_categories=["Email", "Name"],
            legal_basis="consent",
            retention_days=365,
        )

        notice = NoticeVersion.objects.create(
            company=company,
            title=f"{company.name} Privacy & Consent Notice",
            version_number=1,
            summary="Initial published notice covering core service processing and optional consent choices.",
            body=(
                f"{company.name} respects your privacy choices. Only consent-based purposes require your "
                f"opt-in. Contact {company.dpo_email} for privacy inquiries."
            ),
        )
        notice.purposes.set([p_essential, p_analytics, p_marketing])
        notice.publish(actor=admin_user)

        default_origins = list(data.get("allowed_origins") or [])
        domain_clean = data["domain"].strip().rstrip("/")
        if domain_clean:
            if not domain_clean.startswith(("http://", "https://")):
                default_origins.append(f"https://{domain_clean}")
            else:
                default_origins.append(domain_clean)
        default_origins.extend(["http://localhost:3000", "http://localhost:3001"])

        pub_key, raw_pub = ApiKey.generate_key(
            company=company,
            name="Default Web Widget Key",
            key_type="publishable",
            allowed_origins=list(dict.fromkeys(default_origins)),
            created_by=admin_user,
        )
        sec_key, raw_sec = ApiKey.generate_key(
            company=company,
            name="Default Server Secret Key",
            key_type="secret",
            created_by=admin_user,
        )

        record_audit(
            company=company,
            actor_user=admin_user,
            actor_label=admin_user.email,
            action="company.onboarded",
            target_type="Company",
            target_id=str(company.id),
            details={"plan": company.plan},
            request=request,
        )

        login(request, admin_user)
        return Response(
            {
                "user": UserSerializer(admin_user).data,
                "company": CompanySerializer(company).data,
                "publishable_key": raw_pub,
                "secret_key_once": raw_sec,
                "notice_version": NoticeVersionSerializer(notice).data,
                "api_keys": ApiKeySerializer([pub_key, sec_key], many=True).data,
            },
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# Company Admin & Compliance Views (Tenant-Isolated)
# ---------------------------------------------------------------------------


class CompanyProfileView(TenantAPIView):
    permission_classes = [IsCompanyAdmin]

    def get(self, request):
        return Response(CompanySerializer(self.get_tenant_company()).data)

    def patch(self, request):
        company = self.get_tenant_company()
        serializer = CompanySerializer(company, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        record_audit(
            company=company,
            actor_user=request.user,
            actor_label=request.user.email,
            action="company.updated",
            target_type="Company",
            target_id=str(company.id),
            details={"fields": list(serializer.validated_data.keys())},
            request=request,
        )
        return Response(serializer.data)


class DashboardSummaryView(TenantAPIView):
    def get(self, request):
        company = self.get_tenant_company()
        records = ConsentRecord.objects.filter(company=company)
        status_map = dict(records.values("status").annotate(c=Count("id")).values_list("status", "c"))
        granted = status_map.get("granted", 0)
        refused = status_map.get("refused", 0)
        withdrawn = status_map.get("withdrawn", 0)
        total_decisions = granted + refused + withdrawn
        opt_in_rate = round((granted / total_decisions) * 100, 1) if total_decisions else 0.0

        # Purpose breakdown
        purpose_breakdown = []
        for purpose in Purpose.objects.filter(company=company, is_active=True):
            p_counts = dict(
                records.filter(purpose=purpose)
                .values("status")
                .annotate(c=Count("id"))
                .values_list("status", "c")
            )
            purpose_breakdown.append({
                "code": purpose.code,
                "title": purpose.title,
                "legal_basis": purpose.legal_basis,
                "granted": p_counts.get("granted", 0),
                "refused": p_counts.get("refused", 0),
                "withdrawn": p_counts.get("withdrawn", 0),
            })

        # 14-day daily event trend
        since = timezone.now() - timedelta(days=14)
        daily_rows = (
            ConsentEvent.objects.filter(company=company, occurred_at__gte=since)
            .annotate(day=TruncDate("occurred_at"))
            .values("day", "event_type")
            .annotate(count=Count("id"))
            .order_by("day")
        )
        trend_map: dict[str, dict] = {}
        for row in daily_rows:
            day_str = row["day"].isoformat()
            entry = trend_map.setdefault(
                day_str,
                {"date": day_str, "granted": 0, "refused": 0, "withdrawn": 0, "renewed": 0},
            )
            entry[row["event_type"]] = row["count"]

        deliveries = WebhookDelivery.objects.filter(company=company)
        delivery_map = dict(deliveries.values("status").annotate(c=Count("id")).values_list("status", "c"))
        active_notice = NoticeVersion.objects.filter(company=company, status="published").first()

        return Response({
            "company": CompanySerializer(company).data,
            "metrics": {
                "principals_count": DataPrincipal.objects.filter(company=company).count(),
                "purposes_count": Purpose.objects.filter(company=company, is_active=True).count(),
                "consent_records_count": total_decisions,
                "granted_count": granted,
                "refused_count": refused,
                "withdrawn_count": withdrawn,
                "opt_in_rate": opt_in_rate,
                "events_count": ConsentEvent.objects.filter(company=company).count(),
                "active_notice_version": active_notice.version_number if active_notice else None,
                "webhooks_delivered": delivery_map.get("delivered", 0),
                "webhooks_retrying": delivery_map.get("retrying", 0),
                "webhooks_failed": delivery_map.get("failed", 0),
            },
            "purpose_breakdown": purpose_breakdown,
            "event_trend": list(trend_map.values()),
            "recent_audit_logs": AuditLogSerializer(
                AuditLog.objects.filter(company=company)[:8],
                many=True,
            ).data,
        })


class PurposeViewSet(TenantModelViewSet):
    queryset = Purpose.objects.all()
    serializer_class = PurposeSerializer
    permission_classes = [IsComplianceOrAdmin]

    def perform_create(self, serializer):
        purpose = serializer.save(company=self.get_tenant_company())
        record_audit(
            company=purpose.company,
            actor_user=self.request.user,
            actor_label=self.request.user.email,
            action="purpose.created",
            target_type="Purpose",
            target_id=str(purpose.id),
            details={"code": purpose.code, "legal_basis": purpose.legal_basis},
            request=self.request,
        )

    def perform_update(self, serializer):
        purpose = serializer.save()
        record_audit(
            company=purpose.company,
            actor_user=self.request.user,
            actor_label=self.request.user.email,
            action="purpose.updated",
            target_type="Purpose",
            target_id=str(purpose.id),
            details={"code": purpose.code, "is_active": purpose.is_active},
            request=self.request,
        )


class NoticeVersionViewSet(TenantModelViewSet):
    queryset = NoticeVersion.objects.prefetch_related("purposes").all()
    serializer_class = NoticeVersionSerializer
    permission_classes = [IsComplianceOrAdmin]

    def perform_create(self, serializer):
        company = self.get_tenant_company()
        latest = NoticeVersion.objects.filter(company=company).aggregate(m=Max("version_number"))["m"] or 0
        notice = serializer.save(company=company, version_number=latest + 1, status="draft")
        record_audit(
            company=company,
            actor_user=self.request.user,
            actor_label=self.request.user.email,
            action="notice.draft_created",
            target_type="NoticeVersion",
            target_id=str(notice.id),
            details={"version_number": notice.version_number},
            request=self.request,
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.status != "draft":
            return Response(
                {"detail": "Published or archived notice versions cannot be deleted."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        notice = self.get_object()
        try:
            notice.publish(actor=request.user)
        except Exception as exc:  # noqa: BLE001
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        record_audit(
            company=notice.company,
            actor_user=request.user,
            actor_label=request.user.email,
            action="notice.published",
            target_type="NoticeVersion",
            target_id=str(notice.id),
            details={"version_number": notice.version_number},
            request=request,
        )
        return Response(NoticeVersionSerializer(notice).data)


class ConsentRecordViewSet(TenantReadOnlyViewSet):
    queryset = ConsentRecord.objects.select_related("principal", "purpose", "notice_version").all()
    serializer_class = ConsentRecordSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get("status")
        purpose_code = self.request.query_params.get("purpose_code")
        search = self.request.query_params.get("search")
        if status_filter:
            qs = qs.filter(status=status_filter)
        if purpose_code:
            qs = qs.filter(purpose__code=purpose_code)
        if search:
            qs = qs.filter(
                Q(principal__external_ref__icontains=search)
                | Q(principal__email__icontains=search)
                | Q(purpose__title__icontains=search)
            )
        return qs


class ConsentEventViewSet(TenantReadOnlyViewSet):
    queryset = ConsentEvent.objects.select_related("principal", "purpose", "notice_version").all()
    serializer_class = ConsentEventSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        event_type = self.request.query_params.get("event_type")
        purpose_code = self.request.query_params.get("purpose_code")
        if event_type:
            qs = qs.filter(event_type=event_type)
        if purpose_code:
            qs = qs.filter(purpose__code=purpose_code)
        return qs


class ApiKeyViewSet(TenantModelViewSet):
    queryset = ApiKey.objects.all()
    serializer_class = ApiKeySerializer
    permission_classes = [IsCompanyAdmin]

    def create(self, request, *args, **kwargs):
        serializer = ApiKeyCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        company = self.get_tenant_company()
        data = serializer.validated_data
        key_obj, raw_key = ApiKey.generate_key(
            company=company,
            name=data["name"],
            key_type=data["key_type"],
            allowed_origins=data.get("allowed_origins", []),
            created_by=request.user,
        )
        record_audit(
            company=company,
            actor_user=request.user,
            actor_label=request.user.email,
            action="apikey.created",
            target_type="ApiKey",
            target_id=str(key_obj.id),
            details={"key_type": key_obj.key_type, "prefix": key_obj.prefix},
            request=request,
        )
        payload = ApiKeySerializer(key_obj).data
        payload["raw_key_once"] = raw_key
        return Response(payload, status=status.HTTP_201_CREATED)

    def perform_update(self, serializer):
        key_obj = serializer.save()
        record_audit(
            company=key_obj.company,
            actor_user=self.request.user,
            actor_label=self.request.user.email,
            action="apikey.updated",
            target_type="ApiKey",
            target_id=str(key_obj.id),
            details={"is_active": key_obj.is_active, "allowed_origins": key_obj.allowed_origins},
            request=self.request,
        )


class WebhookEndpointViewSet(TenantModelViewSet):
    queryset = WebhookEndpoint.objects.all()
    serializer_class = WebhookEndpointSerializer
    permission_classes = [IsCompanyAdmin]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        company = self.get_tenant_company()
        secret = WebhookEndpoint.generate_signing_secret()
        endpoint = serializer.save(company=company, signing_secret=secret)
        record_audit(
            company=company,
            actor_user=request.user,
            actor_label=request.user.email,
            action="webhook.created",
            target_type="WebhookEndpoint",
            target_id=str(endpoint.id),
            details={"url": endpoint.url},
            request=request,
        )
        data = self.get_serializer(endpoint).data
        data["signing_secret_once"] = secret
        return Response(data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def test(self, request, pk=None):
        endpoint = self.get_object()
        delivery = WebhookDelivery.objects.create(
            company=endpoint.company,
            endpoint=endpoint,
            event_type="consent.test",
            payload={
                "event": "consent.test",
                "occurred_at": timezone.now().isoformat(),
                "company": {
                    "id": str(endpoint.company_id),
                    "slug": endpoint.company.slug,
                    "is_demo": endpoint.company.is_demo,
                },
                "message": "Test delivery from ConsentBridge",
            },
            signature="",
            status="pending",
            max_attempts=1,
        )
        deliver_webhook(delivery)
        return Response(WebhookDeliverySerializer(delivery).data)

    @action(detail=True, methods=["post"])
    def rotate_secret(self, request, pk=None):
        endpoint = self.get_object()
        endpoint.signing_secret = WebhookEndpoint.generate_signing_secret()
        endpoint.save(update_fields=["signing_secret", "updated_at"])
        record_audit(
            company=endpoint.company,
            actor_user=request.user,
            actor_label=request.user.email,
            action="webhook.secret_rotated",
            target_type="WebhookEndpoint",
            target_id=str(endpoint.id),
            request=request,
        )
        return Response({"signing_secret_once": endpoint.signing_secret})


class WebhookDeliveryViewSet(TenantReadOnlyViewSet):
    queryset = WebhookDelivery.objects.select_related("endpoint").all()
    serializer_class = WebhookDeliverySerializer

    @action(detail=True, methods=["post"], permission_classes=[IsComplianceOrAdmin])
    def retry(self, request, pk=None):
        delivery = self.get_object()
        if delivery.status == "delivered":
            return Response({"detail": "Delivery already succeeded."}, status=status.HTTP_400_BAD_REQUEST)
        if delivery.attempt_count >= delivery.max_attempts:
            delivery.max_attempts += 1
            delivery.save(update_fields=["max_attempts"])
        deliver_webhook(delivery)
        return Response(WebhookDeliverySerializer(delivery).data)


class TeamMemberViewSet(TenantModelViewSet):
    queryset = User.objects.exclude(role="super_admin")
    permission_classes = [IsCompanyAdmin]

    def get_serializer_class(self):
        if self.action == "create":
            return TeamMemberCreateSerializer
        if self.action in ("update", "partial_update"):
            return TeamMemberUpdateSerializer
        return UserSerializer

    def perform_create(self, serializer):
        member = serializer.save(company=self.get_tenant_company())
        record_audit(
            company=member.company,
            actor_user=self.request.user,
            actor_label=self.request.user.email,
            action="team.member_added",
            target_type="User",
            target_id=str(member.id),
            details={"email": member.email, "role": member.role},
            request=self.request,
        )

    def perform_update(self, serializer):
        target = self.get_object()
        if target.id == self.request.user.id and serializer.validated_data.get("is_active") is False:
            raise DRFValidationError("You cannot deactivate your own account.")
        member = serializer.save()
        record_audit(
            company=member.company,
            actor_user=self.request.user,
            actor_label=self.request.user.email,
            action="team.member_updated",
            target_type="User",
            target_id=str(member.id),
            details={"role": member.role, "is_active": member.is_active},
            request=self.request,
        )


class AuditLogViewSet(TenantReadOnlyViewSet):
    queryset = AuditLog.objects.all()
    serializer_class = AuditLogSerializer


class ConsentReportCsvView(TenantAPIView):
    def get(self, request):
        company = self.get_tenant_company()
        csv_bytes = generate_consent_csv(company)
        record_audit(
            company=company,
            actor_user=request.user,
            actor_label=request.user.email,
            action="report.csv_exported",
            target_type="Company",
            target_id=str(company.id),
            request=request,
        )
        response = HttpResponse(csv_bytes, content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="{company.slug}-consents.csv"'
        return response


class ConsentReportPdfView(TenantAPIView):
    def get(self, request):
        company = self.get_tenant_company()
        pdf_bytes = generate_consent_pdf(company)
        record_audit(
            company=company,
            actor_user=request.user,
            actor_label=request.user.email,
            action="report.pdf_exported",
            target_type="Company",
            target_id=str(company.id),
            request=request,
        )
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{company.slug}-compliance-report.pdf"'
        return response


# ---------------------------------------------------------------------------
# Public Widget & Server-to-Server API Endpoints
# ---------------------------------------------------------------------------


def _apply_consent_decisions(
    *,
    company: Company,
    principal: DataPrincipal,
    notice: NoticeVersion,
    decisions: list[dict],
    source: str,
    request=None,
    actor_user=None,
    actor_label: str = "widget",
) -> list[ConsentRecord]:
    ip_addr = client_ip_from_request(request) if request else None
    user_agent = (request.META.get("HTTP_USER_AGENT") or "")[:500] if request else ""
    saved_records: list[ConsentRecord] = []

    for item in decisions:
        purpose = Purpose.objects.filter(
            company=company,
            code=item["purpose_code"],
            is_active=True,
        ).first()
        if not purpose:
            raise DRFValidationError(f"Unknown or inactive purpose code '{item['purpose_code']}'.")
        if purpose.legal_basis != "consent":
            raise DRFValidationError(
                f"Purpose '{purpose.code}' relies on '{purpose.legal_basis}' and is informational only, not a consent toggle."
            )

        existing = ConsentRecord.objects.filter(
            company=company,
            principal=principal,
            purpose=purpose,
        ).first()
        new_status = item["status"]
        event_type = "renewed" if (existing and existing.status == "granted" and new_status == "granted") else new_status

        record, _created = ConsentRecord.objects.update_or_create(
            company=company,
            principal=principal,
            purpose=purpose,
            defaults={
                "notice_version": notice,
                "status": new_status,
                "legal_basis": purpose.legal_basis,
                "source": source,
                "ip_address": ip_addr,
                "user_agent": user_agent,
            },
        )
        event = ConsentEvent.objects.create(
            company=company,
            consent_record=record,
            principal=principal,
            purpose=purpose,
            notice_version=notice,
            event_type=event_type,
            source=source,
            metadata={"ip_address": ip_addr},
        )
        record_audit(
            company=company,
            actor_user=actor_user,
            actor_label=actor_label,
            action=f"consent.{event_type}",
            target_type="ConsentRecord",
            target_id=str(record.id),
            details={"purpose": purpose.code, "notice_version": notice.version_number, "source": source},
            request=request,
        )
        enqueue_and_dispatch_consent_webhooks(event)
        saved_records.append(record)

    return saved_records


class PublicWidgetConfigView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [WidgetRateThrottle]

    def get(self, request):
        api_key, _source = _authenticate_public_key(request, allow_secret=False)
        company = api_key.company
        notice = NoticeVersion.objects.filter(company=company, status="published").first()
        if not notice:
            return Response(
                {"detail": "No published privacy notice is configured for this organization."},
                status=status.HTTP_404_NOT_FOUND,
            )

        existing_decisions = {}
        external_ref = (request.query_params.get("external_ref") or "").strip()
        if external_ref:
            principal = DataPrincipal.objects.filter(company=company, external_ref=external_ref).first()
            if principal:
                for rec in ConsentRecord.objects.filter(company=company, principal=principal).select_related("purpose"):
                    existing_decisions[rec.purpose.code] = {
                        "status": rec.status,
                        "updated_at": rec.updated_at.isoformat(),
                    }

        return Response({
            "company": {
                "name": company.name,
                "slug": company.slug,
                "dpo_email": company.dpo_email,
                "is_demo": company.is_demo,
            },
            "notice": {
                "id": str(notice.id),
                "title": notice.title,
                "version_number": notice.version_number,
                "summary": notice.summary,
                "body": notice.body,
                "published_at": notice.published_at.isoformat() if notice.published_at else None,
            },
            "purposes": notice.purpose_snapshot,
            "existing_decisions": existing_decisions,
        })


class PublicConsentSubmitView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [WidgetRateThrottle]

    @transaction.atomic
    def post(self, request):
        api_key, source = _authenticate_public_key(request, allow_secret=True)
        company = api_key.company

        serializer = PublicConsentSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if data.get("notice_version_id"):
            notice = NoticeVersion.objects.filter(
                id=data["notice_version_id"],
                company=company,
                status="published",
            ).first()
            if not notice:
                return Response(
                    {"detail": "Notice version is invalid or not published for this organization."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            notice = NoticeVersion.objects.filter(company=company, status="published").first()
            if not notice:
                return Response(
                    {"detail": "No published notice version found."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        principal, _ = DataPrincipal.objects.update_or_create(
            company=company,
            external_ref=data["external_ref"],
            defaults={
                "email": data["email"].lower(),
                "full_name": data.get("full_name", ""),
            },
        )

        saved = _apply_consent_decisions(
            company=company,
            principal=principal,
            notice=notice,
            decisions=data["decisions"],
            source=source,
            request=request,
            actor_label=f"api_key:{api_key.prefix}",
        )

        return Response(
            {
                "principal": {
                    "external_ref": principal.external_ref,
                    "email": principal.email,
                },
                "notice_version_number": notice.version_number,
                "records": ConsentRecordSerializer(saved, many=True).data,
            },
            status=status.HTTP_201_CREATED,
        )


class PublicServerConsentLookupView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [WidgetRateThrottle]

    def get(self, request):
        auth_header = request.META.get("HTTP_AUTHORIZATION", "")
        secret_header = request.META.get("HTTP_X_CONSENTBRIDGE_SECRET", "")
        if not (auth_header.startswith("Bearer sk_") or secret_header.startswith("sk_")):
            raise PermissionDenied("Server consent lookup requires a secret key (sk_...).")
        api_key, _ = _authenticate_public_key(request, allow_secret=True)
        external_ref = (request.query_params.get("external_ref") or "").strip()
        if not external_ref:
            return Response({"detail": "external_ref query parameter is required."}, status=status.HTTP_400_BAD_REQUEST)

        principal = DataPrincipal.objects.filter(company=api_key.company, external_ref=external_ref).first()
        if not principal:
            return Response({"external_ref": external_ref, "records": []})

        records = ConsentRecord.objects.filter(
            company=api_key.company,
            principal=principal,
        ).select_related("principal", "purpose", "notice_version")
        return Response({
            "company_slug": api_key.company.slug,
            "external_ref": principal.external_ref,
            "email": principal.email,
            "records": ConsentRecordSerializer(records, many=True).data,
        })


class PublicContactSubmitView(APIView):
    """Public contact inquiry endpoint for the marketing website."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = ContactInquirySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        inquiry = serializer.save(ip_address=client_ip_from_request(request))
        send_mail(
            subject=f"[ConsentBridge Contact] {inquiry.topic} — {inquiry.organization}",
            message=(
                f"From: {inquiry.name} <{inquiry.email}>\n"
                f"Organization: {inquiry.organization}\n"
                f"Topic: {inquiry.topic}\n\n"
                f"{inquiry.message}\n"
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[settings.DEFAULT_FROM_EMAIL],
            fail_silently=True,
        )
        return Response(ContactInquirySerializer(inquiry).data, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------------------
# Data Principal Self-Service Portal
# ---------------------------------------------------------------------------


class PortalCompaniesView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        companies = Company.objects.filter(status="active").order_by("name")
        return Response([
            {
                "id": str(c.id),
                "name": c.name,
                "slug": c.slug,
                "industry": c.industry,
                "is_demo": c.is_demo,
            }
            for c in companies
        ])


class PortalMagicLinkRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [MagicLinkRateThrottle]

    def post(self, request):
        serializer = PortalMagicLinkRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        company_slug = serializer.validated_data["company_slug"]
        email = serializer.validated_data["email"].lower()

        company = Company.objects.filter(slug=company_slug, status="active").first()
        principal = DataPrincipal.objects.filter(company=company, email__iexact=email).first() if company else None

        if company and principal:
            _token_obj, raw_token = PrincipalMagicToken.issue_for_principal(principal)
            verify_url = f"{settings.PUBLIC_APP_URL}/portal/verify?token={raw_token}"
            send_mail(
                subject=f"Your {company.name} Consent Preferences Sign-In Link",
                message=(
                    f"Hello {principal.full_name or principal.email},\n\n"
                    f"Use this one-time verification link to manage your privacy preferences for {company.name}:\n"
                    f"{verify_url}\n\n"
                    "This link expires in 30 minutes and can only be used once."
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[principal.email],
                fail_silently=False,
            )
            record_audit(
                company=company,
                actor_label=f"principal:{principal.email}",
                action="portal.magic_link_sent",
                target_type="DataPrincipal",
                target_id=str(principal.id),
                request=request,
            )

        return Response({
            "detail": (
                "If a matching privacy profile exists for this organization, "
                "a one-time sign-in link has been sent to your email."
            )
        })


class PortalVerifyView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = PortalVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token_hash = PrincipalMagicToken.hash_token(serializer.validated_data["token"])
        token_obj = PrincipalMagicToken.objects.select_related("principal", "company").filter(
            token_hash=token_hash
        ).first()

        if not token_obj or not token_obj.is_valid:
            return Response(
                {"detail": "This verification link is invalid or has already expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token_obj.used_at = timezone.now()
        token_obj.save(update_fields=["used_at"])

        request.session["portal_principal_id"] = str(token_obj.principal_id)
        request.session["portal_company_id"] = str(token_obj.company_id)

        record_audit(
            company=token_obj.company,
            actor_label=f"principal:{token_obj.principal.email}",
            action="portal.verified",
            target_type="DataPrincipal",
            target_id=str(token_obj.principal_id),
            request=request,
        )

        return Response({
            "principal": {
                "id": str(token_obj.principal_id),
                "external_ref": token_obj.principal.external_ref,
                "email": token_obj.principal.email,
                "full_name": token_obj.principal.full_name,
            },
            "company": CompanySerializer(token_obj.company).data,
        })


def _get_portal_context(request) -> tuple[DataPrincipal, Company]:
    principal_id = request.session.get("portal_principal_id")
    company_id = request.session.get("portal_company_id")
    if not principal_id or not company_id:
        raise PermissionDenied("Data Principal portal session required.")
    principal = DataPrincipal.objects.select_related("company").filter(
        id=principal_id,
        company_id=company_id,
    ).first()
    if not principal:
        raise PermissionDenied("Invalid portal session.")
    return principal, principal.company


class PortalConsentsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        principal, company = _get_portal_context(request)
        notice = NoticeVersion.objects.filter(company=company, status="published").first()
        records = ConsentRecord.objects.filter(company=company, principal=principal).select_related(
            "purpose", "notice_version"
        )
        events = ConsentEvent.objects.filter(company=company, principal=principal).select_related(
            "purpose", "notice_version"
        )[:40]
        purposes = Purpose.objects.filter(company=company, is_active=True)

        return Response({
            "company": CompanySerializer(company).data,
            "principal": {
                "id": str(principal.id),
                "external_ref": principal.external_ref,
                "email": principal.email,
                "full_name": principal.full_name,
            },
            "active_notice": NoticeVersionSerializer(notice).data if notice else None,
            "purposes": PurposeSerializer(purposes, many=True).data,
            "records": ConsentRecordSerializer(records, many=True).data,
            "events": ConsentEventSerializer(events, many=True).data,
        })


class PortalConsentUpdateView(APIView):
    permission_classes = [permissions.AllowAny]

    @transaction.atomic
    def post(self, request):
        principal, company = _get_portal_context(request)
        notice = NoticeVersion.objects.filter(company=company, status="published").first()
        if not notice:
            return Response({"detail": "No published notice configured."}, status=status.HTTP_400_BAD_REQUEST)

        decisions = request.data.get("decisions") or []
        if not isinstance(decisions, list) or not decisions:
            return Response({"detail": "Provide decisions list."}, status=status.HTTP_400_BAD_REQUEST)

        saved = _apply_consent_decisions(
            company=company,
            principal=principal,
            notice=notice,
            decisions=decisions,
            source="portal",
            request=request,
            actor_label=f"principal:{principal.email}",
        )
        return Response({"records": ConsentRecordSerializer(saved, many=True).data})


class PortalLogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        request.session.pop("portal_principal_id", None)
        request.session.pop("portal_company_id", None)
        return Response({"detail": "Portal session closed."})


# ---------------------------------------------------------------------------
# Super Admin Console Views
# ---------------------------------------------------------------------------


class SuperAdminOverviewView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        companies = Company.objects.all()
        deliveries = WebhookDelivery.objects.all()
        delivery_map = dict(deliveries.values("status").annotate(c=Count("id")).values_list("status", "c"))

        return Response({
            "metrics": {
                "total_companies": companies.count(),
                "demo_companies": companies.filter(is_demo=True).count(),
                "live_companies": companies.filter(is_demo=False).count(),
                "total_users": User.objects.exclude(role="super_admin").count(),
                "total_principals": DataPrincipal.objects.count(),
                "total_consent_records": ConsentRecord.objects.count(),
                "total_consent_events": ConsentEvent.objects.count(),
                "webhooks_delivered": delivery_map.get("delivered", 0),
                "webhooks_retrying": delivery_map.get("retrying", 0),
                "webhooks_failed": delivery_map.get("failed", 0),
            },
            "recent_audit_logs": AuditLogSerializer(AuditLog.objects.all()[:20], many=True).data,
        })


class SuperAdminCompanyViewSet(ReadOnlyModelViewSet):
    queryset = Company.objects.all()
    serializer_class = CompanySerializer
    permission_classes = [IsSuperAdmin]

    def list(self, request, *args, **kwargs):
        companies = self.get_queryset()
        data = []
        for c in companies:
            item = CompanySerializer(c).data
            item["stats"] = {
                "users_count": c.users.count(),
                "purposes_count": c.purposes.filter(is_active=True).count(),
                "principals_count": c.principals.count(),
                "consent_records_count": c.consent_records.count(),
                "consent_events_count": c.consent_events.count(),
            }
            data.append(item)
        return Response({"results": data})

    def partial_update(self, request, pk=None):
        company = self.get_object()
        allowed_fields = {k: v for k, v in request.data.items() if k in ("plan", "status")}
        serializer = CompanySerializer(company, data=allowed_fields, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        record_audit(
            company=company,
            actor_user=request.user,
            actor_label=request.user.email,
            action="superadmin.company_updated",
            target_type="Company",
            target_id=str(company.id),
            details=allowed_fields,
            request=request,
        )
        return Response(serializer.data)


class SuperAdminAuditLogViewSet(ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related("company").all()
    serializer_class = AuditLogSerializer
    permission_classes = [IsSuperAdmin]
