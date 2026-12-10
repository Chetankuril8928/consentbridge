"""Root URL configuration for ConsentBridge."""
from pathlib import Path

from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, Http404, JsonResponse
from django.urls import include, path


def api_root(_request):
    return JsonResponse({
        "service": "consentbridge-api",
        "status": "ok",
        "endpoints": {
            "health": "/health/",
            "api": "/api/v1/",
            "sdk": "/sdk/consentbridge.js",
            "admin": "/django-admin/",
        },
    })


def health_check(_request):
    return JsonResponse({"status": "ok", "service": "consentbridge-api"})


def serve_sdk(_request):
    sdk_file = Path(settings.SDK_DIR) / "consentbridge.js"
    if not sdk_file.exists():
        raise Http404("ConsentBridge SDK bundle not found.")
    response = FileResponse(open(sdk_file, "rb"), content_type="application/javascript; charset=utf-8")
    response["Access-Control-Allow-Origin"] = "*"
    response["Cache-Control"] = "public, max-age=300"
    return response


urlpatterns = [
    path("", api_root, name="api-root"),
    path("health/", health_check, name="health-check"),
    path("sdk/consentbridge.js", serve_sdk, name="sdk-bundle"),
    path("django-admin/", admin.site.urls),
    path("api/v1/", include("consent.urls")),
]
