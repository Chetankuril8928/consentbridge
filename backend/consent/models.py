"""Multi-tenant models for ConsentBridge."""
import hashlib
import secrets
import uuid
from urllib.parse import urlparse

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class Company(models.Model):
    """Tenant organization using ConsentBridge."""

    PLAN_CHOICES = [
        ("starter", "Starter"),
        ("growth", "Growth"),
        ("enterprise", "Enterprise"),
    ]
    STATUS_CHOICES = [
        ("active", "Active"),
        ("onboarding", "Onboarding"),
        ("suspended", "Suspended"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=160, unique=True)
    industry = models.CharField(max_length=100, default="Technology")
    domain = models.CharField(max_length=255, blank=True)
    dpo_name = models.CharField(max_length=150, blank=True)
    dpo_email = models.EmailField(blank=True)
    plan = models.CharField(max_length=20, choices=PLAN_CHOICES, default="starter")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "companies"

    def __str__(self) -> str:
        suffix = " (Demo data)" if self.is_demo else ""
        return f"{self.name}{suffix}"


class UserManager(BaseUserManager):
    """Custom manager for ConsentBridge users."""

    def create_user(self, email: str, password: str | None = None, **extra_fields):
        if not email:
            raise ValueError("Email address is required.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.full_clean()
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("role", "super_admin")
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("company", None)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """Platform Super Admin or tenant-scoped company staff user."""

    ROLE_CHOICES = [
        ("super_admin", "Super Admin"),
        ("admin", "Company Admin"),
        ("compliance_manager", "Compliance Manager"),
        ("viewer", "Viewer"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150)
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="users",
        null=True,
        blank=True,
    )
    role = models.CharField(max_length=30, choices=ROLE_CHOICES, default="viewer")
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        ordering = ["email"]

    def clean(self):
        if self.role == "super_admin" and self.company_id is not None:
            raise ValidationError("Super Admin users cannot belong to a specific company tenant.")
        if self.role != "super_admin" and self.company_id is None:
            raise ValidationError("Company staff users must belong to a company tenant.")

    def __str__(self) -> str:
        return f"{self.email} ({self.role})"


class ApiKey(models.Model):
    """Publishable (origin-restricted) and secret (hashed-only) tenant API keys."""

    KEY_TYPE_CHOICES = [
        ("publishable", "Publishable"),
        ("secret", "Secret"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="api_keys")
    name = models.CharField(max_length=120)
    key_type = models.CharField(max_length=20, choices=KEY_TYPE_CHOICES)
    prefix = models.CharField(max_length=24)
    # Publishable keys are safe to display to site integrators; secret keys store ONLY key_hash.
    publishable_key = models.CharField(max_length=128, unique=True, null=True, blank=True)
    key_hash = models.CharField(max_length=64, unique=True)
    allowed_origins = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)
    last_used_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_api_keys",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @staticmethod
    def hash_raw_key(raw_key: str) -> str:
        return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()

    @classmethod
    def generate_key(
        cls,
        company: Company,
        name: str,
        key_type: str,
        allowed_origins: list[str] | None = None,
        created_by: User | None = None,
        raw_override: str | None = None,
    ) -> tuple["ApiKey", str]:
        if key_type not in ("publishable", "secret"):
            raise ValueError("key_type must be 'publishable' or 'secret'.")
        token_prefix = "pk_live_" if key_type == "publishable" else "sk_live_"
        raw_key = raw_override or f"{token_prefix}{secrets.token_urlsafe(24)}"
        normalized_origins = [
            o.strip().rstrip("/") for o in (allowed_origins or []) if isinstance(o, str) and o.strip()
        ]
        obj = cls.objects.create(
            company=company,
            name=name,
            key_type=key_type,
            prefix=raw_key[:16],
            publishable_key=raw_key if key_type == "publishable" else None,
            key_hash=cls.hash_raw_key(raw_key),
            allowed_origins=normalized_origins if key_type == "publishable" else [],
            created_by=created_by,
        )
        return obj, raw_key

    def is_origin_allowed(self, origin: str | None) -> bool:
        """Verify request Origin against registered allowed_origins for publishable keys."""
        if self.key_type != "publishable":
            return True
        if not origin:
            return False
        parsed = urlparse(origin.strip())
        normalized = f"{parsed.scheme}://{parsed.netloc}".rstrip("/").lower()
        allowed = {o.strip().rstrip("/").lower() for o in (self.allowed_origins or [])}
        return normalized in allowed

    def __str__(self) -> str:
        return f"{self.company.slug}:{self.key_type}:{self.prefix}..."


class Purpose(models.Model):
    """Processing purpose configured by a tenant."""

    LEGAL_BASIS_CHOICES = [
        ("consent", "Consent"),
        ("contract", "Contractual Necessity"),
        ("legal_obligation", "Legal Obligation"),
        ("legitimate_interest", "Legitimate Interest"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="purposes")
    code = models.SlugField(max_length=80)
    title = models.CharField(max_length=150)
    description = models.TextField()
    data_categories = models.JSONField(default=list)
    legal_basis = models.CharField(max_length=30, choices=LEGAL_BASIS_CHOICES, default="consent")
    retention_days = models.PositiveIntegerField(default=365)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("company", "code")]
        ordering = ["title"]

    @property
    def requires_consent_choice(self) -> bool:
        """Only consent-based purposes appear as interactive toggles."""
        return self.legal_basis == "consent"

    def __str__(self) -> str:
        return f"{self.company.slug}:{self.code} ({self.legal_basis})"


class NoticeVersion(models.Model):
    """Privacy notice version. Immutable once published."""

    STATUS_CHOICES = [
        ("draft", "Draft"),
        ("published", "Published"),
        ("archived", "Archived"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="notices")
    title = models.CharField(max_length=200)
    version_number = models.PositiveIntegerField()
    summary = models.TextField()
    body = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    purposes = models.ManyToManyField(Purpose, related_name="notice_versions", blank=True)
    purpose_snapshot = models.JSONField(default=list, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    published_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="published_notices",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("company", "version_number")]
        ordering = ["-version_number"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            existing = NoticeVersion.objects.filter(pk=self.pk).first()
            if existing and existing.status in ("published", "archived"):
                immutable_fields = ("title", "summary", "body", "version_number", "purpose_snapshot", "company_id")
                for field in immutable_fields:
                    if getattr(existing, field) != getattr(self, field):
                        raise ValidationError(
                            f"NoticeVersion v{existing.version_number} is {existing.status} and immutable."
                        )
                if existing.status == "archived" and self.status != "archived":
                    raise ValidationError("Archived notice versions cannot be reopened.")
        super().save(*args, **kwargs)

    def publish(self, actor: User | None = None):
        if self.status != "draft":
            raise ValidationError("Only draft notices can be published.")
        linked_purposes = list(self.purposes.filter(company=self.company, is_active=True).order_by("title"))
        if not linked_purposes:
            raise ValidationError("A notice must include at least one active purpose before publishing.")

        # Archive previously published notice(s) for this tenant.
        NoticeVersion.objects.filter(company=self.company, status="published").exclude(pk=self.pk).update(
            status="archived"
        )

        self.purpose_snapshot = [
            {
                "id": str(p.id),
                "code": p.code,
                "title": p.title,
                "description": p.description,
                "data_categories": p.data_categories,
                "legal_basis": p.legal_basis,
                "requires_choice": p.requires_consent_choice,
                "retention_days": p.retention_days,
            }
            for p in linked_purposes
        ]
        self.status = "published"
        self.published_at = timezone.now()
        self.published_by = actor
        self.save()

    def __str__(self) -> str:
        return f"{self.company.slug} v{self.version_number} ({self.status})"


class DataPrincipal(models.Model):
    """Individual whose personal data is processed by a tenant."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="principals")
    external_ref = models.CharField(max_length=150)
    email = models.EmailField()
    full_name = models.CharField(max_length=150, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("company", "external_ref")]
        indexes = [
            models.Index(fields=["company", "email"]),
        ]
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.company.slug}:{self.external_ref} ({self.email})"


class PrincipalMagicToken(models.Model):
    """One-time email verification link token for Data Principal portal sign-in."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="magic_tokens")
    principal = models.ForeignKey(DataPrincipal, on_delete=models.CASCADE, related_name="magic_tokens")
    token_hash = models.CharField(max_length=64, unique=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @staticmethod
    def hash_token(raw_token: str) -> str:
        return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

    @classmethod
    def issue_for_principal(cls, principal: DataPrincipal, ttl_minutes: int = 30) -> tuple["PrincipalMagicToken", str]:
        raw_token = secrets.token_urlsafe(32)
        obj = cls.objects.create(
            company=principal.company,
            principal=principal,
            token_hash=cls.hash_token(raw_token),
            expires_at=timezone.now() + timezone.timedelta(minutes=ttl_minutes),
        )
        return obj, raw_token

    @property
    def is_valid(self) -> bool:
        return self.used_at is None and self.expires_at > timezone.now()


class ConsentRecord(models.Model):
    """Current consent state per DataPrincipal and Purpose within a tenant."""

    STATUS_CHOICES = [
        ("granted", "Granted"),
        ("refused", "Refused"),
        ("withdrawn", "Withdrawn"),
    ]
    SOURCE_CHOICES = [
        ("widget", "Embeddable Widget"),
        ("portal", "Data Principal Portal"),
        ("api", "Server API"),
        ("admin_seed", "Demo Seed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="consent_records")
    principal = models.ForeignKey(DataPrincipal, on_delete=models.CASCADE, related_name="consent_records")
    purpose = models.ForeignKey(Purpose, on_delete=models.CASCADE, related_name="consent_records")
    notice_version = models.ForeignKey(
        NoticeVersion,
        on_delete=models.PROTECT,
        related_name="consent_records",
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES)
    legal_basis = models.CharField(max_length=30, default="consent")
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="widget")
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=512, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("company", "principal", "purpose")]
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.principal.external_ref}:{self.purpose.code}={self.status}"


class ConsentEvent(models.Model):
    """Append-only immutable ledger of consent state changes."""

    EVENT_CHOICES = [
        ("granted", "Granted"),
        ("refused", "Refused"),
        ("withdrawn", "Withdrawn"),
        ("renewed", "Renewed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="consent_events")
    consent_record = models.ForeignKey(ConsentRecord, on_delete=models.CASCADE, related_name="events")
    principal = models.ForeignKey(DataPrincipal, on_delete=models.CASCADE, related_name="consent_events")
    purpose = models.ForeignKey(Purpose, on_delete=models.CASCADE, related_name="consent_events")
    notice_version = models.ForeignKey(NoticeVersion, on_delete=models.PROTECT, related_name="consent_events")
    event_type = models.CharField(max_length=20, choices=EVENT_CHOICES)
    source = models.CharField(max_length=20, default="widget")
    metadata = models.JSONField(default=dict, blank=True)
    occurred_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-occurred_at"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValidationError("ConsentEvent records are append-only and cannot be modified.")
        super().save(*args, **kwargs)


class WebhookEndpoint(models.Model):
    """Tenant webhook subscription for consent lifecycle notifications."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="webhook_endpoints")
    url = models.URLField(max_length=500)
    description = models.CharField(max_length=200, blank=True)
    events = models.JSONField(default=list)
    signing_secret = models.CharField(max_length=128)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @staticmethod
    def generate_signing_secret() -> str:
        return f"whsec_{secrets.token_urlsafe(24)}"


class WebhookDelivery(models.Model):
    """Database-backed queue and delivery log for outbound webhooks."""

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("delivered", "Delivered"),
        ("retrying", "Retrying"),
        ("failed", "Failed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="webhook_deliveries")
    endpoint = models.ForeignKey(WebhookEndpoint, on_delete=models.CASCADE, related_name="deliveries")
    event_type = models.CharField(max_length=60)
    payload = models.JSONField()
    signature = models.CharField(max_length=200)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    attempt_count = models.PositiveIntegerField(default=0)
    max_attempts = models.PositiveIntegerField(default=5)
    next_retry_at = models.DateTimeField(null=True, blank=True)
    response_status = models.IntegerField(null=True, blank=True)
    response_body = models.TextField(blank=True)
    last_error = models.TextField(blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class AuditLog(models.Model):
    """Immutable audit log of state changes across tenants and platform."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="audit_logs",
        null=True,
        blank=True,
    )
    actor_user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_logs",
    )
    actor_label = models.CharField(max_length=200)
    action = models.CharField(max_length=100)
    target_type = models.CharField(max_length=80)
    target_id = models.CharField(max_length=100)
    details = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValidationError("AuditLog records are immutable.")
        super().save(*args, **kwargs)


class ContactInquiry(models.Model):
    """Public contact inquiry submitted from the marketing website."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150)
    email = models.EmailField()
    organization = models.CharField(max_length=150)
    topic = models.CharField(max_length=120, default="Product Walkthrough")
    message = models.TextField(max_length=4000)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.organization} - {self.email} ({self.topic})"
