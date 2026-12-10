"""Custom DRF throttle classes for ConsentBridge endpoints."""
from rest_framework.throttling import AnonRateThrottle


class AuthRateThrottle(AnonRateThrottle):
    scope = "auth"


class WidgetRateThrottle(AnonRateThrottle):
    scope = "widget"


class MagicLinkRateThrottle(AnonRateThrottle):
    scope = "magic_link"
