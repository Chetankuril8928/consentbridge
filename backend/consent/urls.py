"""URL routing for ConsentBridge API v1."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ApiKeyViewSet,
    AuditLogViewSet,
    CompanyProfileView,
    ConsentEventViewSet,
    ConsentRecordViewSet,
    ConsentReportCsvView,
    ConsentReportPdfView,
    CsrfCookieView,
    DashboardSummaryView,
    LoginView,
    LogoutView,
    MeView,
    NoticeVersionViewSet,
    OnboardingView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    PortalCompaniesView,
    PortalConsentUpdateView,
    PortalConsentsView,
    PortalLogoutView,
    PortalMagicLinkRequestView,
    PortalVerifyView,
    PublicConsentSubmitView,
    PublicContactSubmitView,
    PublicServerConsentLookupView,
    PublicWidgetConfigView,
    PurposeViewSet,
    SuperAdminAuditLogViewSet,
    SuperAdminCompanyViewSet,
    SuperAdminOverviewView,
    TeamMemberViewSet,
    WebhookDeliveryViewSet,
    WebhookEndpointViewSet,
)

router = DefaultRouter()
router.register(r"purposes", PurposeViewSet, basename="purpose")
router.register(r"notices", NoticeVersionViewSet, basename="notice")
router.register(r"consents", ConsentRecordViewSet, basename="consent")
router.register(r"consent-events", ConsentEventViewSet, basename="consent-event")
router.register(r"api-keys", ApiKeyViewSet, basename="api-key")
router.register(r"webhooks", WebhookEndpointViewSet, basename="webhook")
router.register(r"webhook-deliveries", WebhookDeliveryViewSet, basename="webhook-delivery")
router.register(r"team", TeamMemberViewSet, basename="team")
router.register(r"audit-logs", AuditLogViewSet, basename="audit-log")
router.register(r"super-admin/companies", SuperAdminCompanyViewSet, basename="super-admin-company")
router.register(r"super-admin/audit-logs", SuperAdminAuditLogViewSet, basename="super-admin-audit")

urlpatterns = [
    path("auth/csrf/", CsrfCookieView.as_view(), name="auth-csrf"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    path("auth/password-reset/", PasswordResetRequestView.as_view(), name="auth-password-reset"),
    path("auth/password-reset/confirm/", PasswordResetConfirmView.as_view(), name="auth-password-reset-confirm"),
    path("onboarding/", OnboardingView.as_view(), name="onboarding"),
    path("company/", CompanyProfileView.as_view(), name="company-profile"),
    path("dashboard/summary/", DashboardSummaryView.as_view(), name="dashboard-summary"),
    path("reports/consents.csv", ConsentReportCsvView.as_view(), name="report-csv"),
    path("reports/consents.pdf", ConsentReportPdfView.as_view(), name="report-pdf"),
    path("public/widget-config/", PublicWidgetConfigView.as_view(), name="public-widget-config"),
    path("public/consents/", PublicConsentSubmitView.as_view(), name="public-consent-submit"),
    path("public/contact/", PublicContactSubmitView.as_view(), name="public-contact"),
    path("public/server/consents/", PublicServerConsentLookupView.as_view(), name="public-server-consents"),
    path("portal/companies/", PortalCompaniesView.as_view(), name="portal-companies"),
    path("portal/magic-link/", PortalMagicLinkRequestView.as_view(), name="portal-magic-link"),
    path("portal/verify/", PortalVerifyView.as_view(), name="portal-verify"),
    path("portal/consents/", PortalConsentsView.as_view(), name="portal-consents"),
    path("portal/consents/update/", PortalConsentUpdateView.as_view(), name="portal-consent-update"),
    path("portal/logout/", PortalLogoutView.as_view(), name="portal-logout"),
    path("super-admin/overview/", SuperAdminOverviewView.as_view(), name="super-admin-overview"),
    path("", include(router.urls)),
]
