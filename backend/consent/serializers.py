"""DRF serializers with strict validation for ConsentBridge."""
import re

from django.contrib.auth.password_validation import validate_password
from django.utils.text import slugify
from rest_framework import serializers

from .models import (
    ApiKey,
    AuditLog,
    Company,
    ConsentEvent,
    ConsentRecord,
    ContactInquiry,
    DataPrincipal,
    NoticeVersion,
    Purpose,
    User,
    WebhookDelivery,
    WebhookEndpoint,
)


class CompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = [
            "id",
            "name",
            "slug",
            "industry",
            "domain",
            "dpo_name",
            "dpo_email",
            "plan",
            "status",
            "is_demo",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "slug", "is_demo", "created_at", "updated_at"]


class UserSerializer(serializers.ModelSerializer):
    company = CompanySerializer(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role", "is_active", "company", "created_at"]
        read_only_fields = ["id", "created_at"]


class TeamMemberCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role", "password", "is_active", "created_at"]
        read_only_fields = ["id", "is_active", "created_at"]

    def validate_role(self, value):
        if value not in ("admin", "compliance_manager", "viewer"):
            raise serializers.ValidationError("Role must be admin, compliance_manager, or viewer.")
        return value

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        password = validated_data.pop("password")
        company = validated_data.pop("company")
        return User.objects.create_user(company=company, password=password, **validated_data)


class TeamMemberUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["full_name", "role", "is_active"]

    def validate_role(self, value):
        if value not in ("admin", "compliance_manager", "viewer"):
            raise serializers.ValidationError("Role must be admin, compliance_manager, or viewer.")
        return value


class OnboardingSerializer(serializers.Serializer):
    company_name = serializers.CharField(max_length=150)
    industry = serializers.CharField(max_length=100, default="Technology")
    domain = serializers.CharField(max_length=255)
    dpo_name = serializers.CharField(max_length=150)
    dpo_email = serializers.EmailField()
    plan = serializers.ChoiceField(choices=["starter", "growth", "enterprise"], default="starter")
    admin_name = serializers.CharField(max_length=150)
    admin_email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    allowed_origins = serializers.ListField(
        child=serializers.URLField(),
        required=False,
        default=list,
    )

    def validate_admin_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.lower()

    def validate_password(self, value):
        validate_password(value)
        return value

    def build_unique_slug(self, name: str) -> str:
        base = slugify(name) or "company"
        slug = base
        counter = 1
        while Company.objects.filter(slug=slug).exists():
            counter += 1
            slug = f"{base}-{counter}"
        return slug


class ApiKeySerializer(serializers.ModelSerializer):
    class Meta:
        model = ApiKey
        fields = [
            "id",
            "name",
            "key_type",
            "prefix",
            "publishable_key",
            "allowed_origins",
            "is_active",
            "last_used_at",
            "created_at",
        ]
        read_only_fields = ["id", "key_type", "prefix", "publishable_key", "last_used_at", "created_at"]


class ApiKeyCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    key_type = serializers.ChoiceField(choices=["publishable", "secret"])
    allowed_origins = serializers.ListField(
        child=serializers.CharField(max_length=255),
        required=False,
        default=list,
    )

    def validate_allowed_origins(self, value):
        cleaned = []
        for origin in value:
            origin = origin.strip().rstrip("/")
            if origin and not re.match(r"^https?://[^\s/$.?#].[^\s]*$", origin, re.I):
                raise serializers.ValidationError(f"Invalid origin URL: {origin}")
            if origin:
                cleaned.append(origin)
        return cleaned


class PurposeSerializer(serializers.ModelSerializer):
    requires_choice = serializers.BooleanField(source="requires_consent_choice", read_only=True)

    class Meta:
        model = Purpose
        fields = [
            "id",
            "code",
            "title",
            "description",
            "data_categories",
            "legal_basis",
            "requires_choice",
            "retention_days",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "requires_choice", "created_at", "updated_at"]

    def validate_data_categories(self, value):
        if not isinstance(value, list) or not all(isinstance(v, str) and v.strip() for v in value):
            raise serializers.ValidationError("data_categories must be a non-empty list of strings.")
        return [v.strip() for v in value]

    def validate_code(self, value):
        cleaned = slugify(value).replace("-", "_")
        if not cleaned:
            raise serializers.ValidationError("Invalid purpose code.")
        request = self.context.get("request")
        if request and getattr(request.user, "company_id", None):
            qs = Purpose.objects.filter(company_id=request.user.company_id, code=cleaned)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError("A purpose with this code already exists in your company.")
        return cleaned


class NoticeVersionSerializer(serializers.ModelSerializer):
    purpose_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Purpose.objects.all(),
        source="purposes",
        required=False,
    )

    class Meta:
        model = NoticeVersion
        fields = [
            "id",
            "title",
            "version_number",
            "summary",
            "body",
            "status",
            "purpose_ids",
            "purpose_snapshot",
            "published_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "version_number",
            "status",
            "purpose_snapshot",
            "published_at",
            "created_at",
            "updated_at",
        ]

    def validate_purpose_ids(self, purposes):
        request = self.context.get("request")
        company_id = getattr(getattr(request, "user", None), "company_id", None)
        for p in purposes:
            if p.company_id != company_id:
                raise serializers.ValidationError("All purposes must belong to your company.")
        return purposes

    def update(self, instance, validated_data):
        if instance.status != "draft":
            raise serializers.ValidationError("Published or archived notice versions are immutable.")
        return super().update(instance, validated_data)


class DataPrincipalSerializer(serializers.ModelSerializer):
    class Meta:
        model = DataPrincipal
        fields = ["id", "external_ref", "email", "full_name", "created_at", "updated_at"]


class ConsentRecordSerializer(serializers.ModelSerializer):
    principal = DataPrincipalSerializer(read_only=True)
    purpose = PurposeSerializer(read_only=True)
    notice_version_number = serializers.IntegerField(source="notice_version.version_number", read_only=True)

    class Meta:
        model = ConsentRecord
        fields = [
            "id",
            "principal",
            "purpose",
            "notice_version",
            "notice_version_number",
            "status",
            "legal_basis",
            "source",
            "ip_address",
            "created_at",
            "updated_at",
        ]


class ConsentEventSerializer(serializers.ModelSerializer):
    principal_ref = serializers.CharField(source="principal.external_ref", read_only=True)
    principal_email = serializers.EmailField(source="principal.email", read_only=True)
    purpose_code = serializers.CharField(source="purpose.code", read_only=True)
    purpose_title = serializers.CharField(source="purpose.title", read_only=True)
    notice_version_number = serializers.IntegerField(source="notice_version.version_number", read_only=True)

    class Meta:
        model = ConsentEvent
        fields = [
            "id",
            "principal_ref",
            "principal_email",
            "purpose_code",
            "purpose_title",
            "notice_version_number",
            "event_type",
            "source",
            "metadata",
            "occurred_at",
        ]


class WebhookEndpointSerializer(serializers.ModelSerializer):
    signing_secret_preview = serializers.SerializerMethodField()

    class Meta:
        model = WebhookEndpoint
        fields = [
            "id",
            "url",
            "description",
            "events",
            "is_active",
            "signing_secret_preview",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "signing_secret_preview", "created_at", "updated_at"]

    def get_signing_secret_preview(self, obj):
        return f"{obj.signing_secret[:10]}••••••••" if obj.signing_secret else ""

    def validate_events(self, value):
        allowed = {"consent.granted", "consent.refused", "consent.withdrawn", "consent.renewed", "*"}
        if not isinstance(value, list) or not value:
            raise serializers.ValidationError("Provide at least one webhook event.")
        invalid = [ev for ev in value if ev not in allowed]
        if invalid:
            raise serializers.ValidationError(f"Unsupported webhook events: {', '.join(invalid)}")
        return value


class WebhookDeliverySerializer(serializers.ModelSerializer):
    endpoint_url = serializers.URLField(source="endpoint.url", read_only=True)

    class Meta:
        model = WebhookDelivery
        fields = [
            "id",
            "endpoint",
            "endpoint_url",
            "event_type",
            "payload",
            "signature",
            "status",
            "attempt_count",
            "max_attempts",
            "next_retry_at",
            "response_status",
            "response_body",
            "last_error",
            "delivered_at",
            "created_at",
        ]


class AuditLogSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True, default="Platform")
    company_is_demo = serializers.BooleanField(source="company.is_demo", read_only=True, default=False)

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "company_name",
            "company_is_demo",
            "actor_label",
            "action",
            "target_type",
            "target_id",
            "details",
            "ip_address",
            "created_at",
        ]


class ConsentDecisionItemSerializer(serializers.Serializer):
    purpose_code = serializers.SlugField(max_length=80)
    status = serializers.ChoiceField(choices=["granted", "refused", "withdrawn"])


class PublicConsentSubmitSerializer(serializers.Serializer):
    external_ref = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    full_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    notice_version_id = serializers.UUIDField(required=False)
    decisions = ConsentDecisionItemSerializer(many=True)

    def validate_decisions(self, value):
        if not value:
            raise serializers.ValidationError("At least one consent decision is required.")
        return value


class PortalMagicLinkRequestSerializer(serializers.Serializer):
    company_slug = serializers.SlugField(max_length=160)
    email = serializers.EmailField()


class PortalVerifySerializer(serializers.Serializer):
    token = serializers.CharField(max_length=256)


class ContactInquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactInquiry
        fields = ["id", "name", "email", "organization", "topic", "message", "created_at"]
        read_only_fields = ["id", "created_at"]


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField(max_length=128)
    token = serializers.CharField(max_length=256)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_new_password(self, value):
        validate_password(value)
        return value
