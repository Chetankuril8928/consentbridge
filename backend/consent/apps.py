from django.apps import AppConfig


def _cors_allow_public_sdk(sender, request, **kwargs):
    """Allow cross-origin widget requests on /api/v1/public/; origin policy is enforced per ApiKey."""
    return request.path.startswith("/api/v1/public/")


class ConsentConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "consent"
    verbose_name = "ConsentBridge Core"

    def ready(self):
        from corsheaders.signals import check_request_enabled

        check_request_enabled.connect(_cors_allow_public_sdk)
