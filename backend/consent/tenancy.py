"""Tenant isolation mixins, base API views, and role-based permissions."""
from rest_framework import permissions
from rest_framework.exceptions import PermissionDenied
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet, ReadOnlyModelViewSet

from .models import AuditLog


def client_ip_from_request(request) -> str | None:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def record_audit(
    *,
    company,
    action: str,
    target_type: str,
    target_id: str,
    actor_user=None,
    actor_label: str = "system",
    details: dict | None = None,
    request=None,
) -> AuditLog:
    return AuditLog.objects.create(
        company=company,
        actor_user=actor_user,
        actor_label=actor_label,
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        details=details or {},
        ip_address=client_ip_from_request(request) if request else None,
    )


class IsCompanyMember(permissions.BasePermission):
    """Requires an authenticated staff user bound to a company tenant."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.company_id is not None
            and user.role in ("admin", "compliance_manager", "viewer")
        )


class IsComplianceOrAdmin(IsCompanyMember):
    """Write permission for Company Admin and Compliance Manager roles."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return request.user.role in ("admin", "compliance_manager")


class IsCompanyAdmin(IsCompanyMember):
    """Write permission restricted to Company Admin."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return request.user.role == "admin"


class IsSuperAdmin(permissions.BasePermission):
    """Platform-level Super Admin access."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.role == "super_admin"
            and user.company_id is None
        )


class TenantScopedMixin:
    """Enforces single-tenant queryset filtering and object ownership checks."""

    permission_classes = [IsCompanyMember]

    def get_tenant_company(self):
        company = getattr(self.request.user, "company", None)
        if company is None:
            raise PermissionDenied("Tenant context is required.")
        return company

    def get_queryset(self):
        qs = super().get_queryset()
        return qs.filter(company_id=self.get_tenant_company().id)

    def perform_create(self, serializer):
        serializer.save(company=self.get_tenant_company())


class TenantModelViewSet(TenantScopedMixin, ModelViewSet):
    """Base ModelViewSet guaranteed to scope all reads and writes to the caller's tenant."""


class TenantReadOnlyViewSet(TenantScopedMixin, ReadOnlyModelViewSet):
    """Base ReadOnlyModelViewSet scoped to the caller's tenant."""


class TenantAPIView(APIView):
    """Base APIView enforcing authenticated tenant context."""

    permission_classes = [IsCompanyMember]

    def get_tenant_company(self):
        company = getattr(self.request.user, "company", None)
        if company is None:
            raise PermissionDenied("Tenant context is required.")
        return company
