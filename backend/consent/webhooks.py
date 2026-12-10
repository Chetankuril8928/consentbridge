"""HMAC-signed webhook delivery and database-backed retry queue."""
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from .models import ConsentEvent, WebhookDelivery, WebhookEndpoint


def sign_webhook_payload(secret: str, timestamp: int, payload_bytes: bytes) -> str:
    """Create a `t=<ts>,v1=<hmac>` signature header value."""
    signed_content = f"{timestamp}.".encode("utf-8") + payload_bytes
    digest = hmac.new(secret.encode("utf-8"), signed_content, hashlib.sha256).hexdigest()
    return f"t={timestamp},v1={digest}"


def verify_webhook_signature(secret: str, signature_header: str, payload_bytes: bytes) -> bool:
    """Verify a `t=<ts>,v1=<hmac>` signature header."""
    parts = {}
    for item in signature_header.split(","):
        if "=" in item:
            k, v = item.strip().split("=", 1)
            parts[k] = v
    if "t" not in parts or "v1" not in parts:
        return False
    expected = sign_webhook_payload(secret, int(parts["t"]), payload_bytes)
    expected_v1 = expected.split("v1=", 1)[1]
    return hmac.compare_digest(expected_v1, parts["v1"])


def _default_http_post(url: str, body_bytes: bytes, headers: dict[str, str]) -> tuple[int, str]:
    req = urllib.request.Request(url, data=body_bytes, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=3) as resp:
            return resp.status, resp.read(512).decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        body = exc.read(512).decode("utf-8", errors="replace") if exc.fp else str(exc)
        return exc.code, body


def deliver_webhook(delivery: WebhookDelivery, http_post=None) -> WebhookDelivery:
    """Attempt delivery of a WebhookDelivery row and update retry/failure state."""
    poster = http_post or _default_http_post
    payload_bytes = json.dumps(delivery.payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    ts = int(time.time())
    signature = sign_webhook_payload(delivery.endpoint.signing_secret, ts, payload_bytes)
    delivery.signature = signature
    delivery.attempt_count += 1

    headers = {
        "Content-Type": "application/json",
        "User-Agent": "ConsentBridge-Webhook/1.0",
        "X-ConsentBridge-Event": delivery.event_type,
        "X-ConsentBridge-Delivery-Id": str(delivery.id),
        "X-ConsentBridge-Signature": signature,
    }

    try:
        status_code, resp_body = poster(delivery.endpoint.url, payload_bytes, headers)
        delivery.response_status = status_code
        delivery.response_body = (resp_body or "")[:1000]
        if 200 <= status_code < 300:
            delivery.status = "delivered"
            delivery.delivered_at = timezone.now()
            delivery.next_retry_at = None
            delivery.last_error = ""
        else:
            _schedule_retry_or_fail(delivery, f"HTTP {status_code}: {delivery.response_body}")
    except Exception as exc:  # noqa: BLE001
        _schedule_retry_or_fail(delivery, str(exc))

    delivery.save()
    return delivery


def _schedule_retry_or_fail(delivery: WebhookDelivery, error_message: str) -> None:
    delivery.last_error = error_message[:1000]
    if delivery.attempt_count >= delivery.max_attempts:
        delivery.status = "failed"
        delivery.next_retry_at = None
    else:
        backoff_seconds = 30 * (2 ** (delivery.attempt_count - 1))
        delivery.status = "retrying"
        delivery.next_retry_at = timezone.now() + timedelta(seconds=backoff_seconds)


def build_consent_event_payload(event: ConsentEvent) -> dict:
    return {
        "event": f"consent.{event.event_type}",
        "occurred_at": event.occurred_at.isoformat(),
        "company": {
            "id": str(event.company_id),
            "slug": event.company.slug,
            "is_demo": event.company.is_demo,
        },
        "principal": {
            "id": str(event.principal_id),
            "external_ref": event.principal.external_ref,
            "email": event.principal.email,
        },
        "purpose": {
            "id": str(event.purpose_id),
            "code": event.purpose.code,
            "legal_basis": event.purpose.legal_basis,
        },
        "notice_version": {
            "id": str(event.notice_version_id),
            "version_number": event.notice_version.version_number,
        },
        "source": event.source,
    }


def enqueue_and_dispatch_consent_webhooks(event: ConsentEvent, http_post=None) -> list[WebhookDelivery]:
    """Queue and immediately attempt webhook delivery for matching active endpoints."""
    event_name = f"consent.{event.event_type}"
    endpoints = WebhookEndpoint.objects.filter(company=event.company, is_active=True)
    deliveries: list[WebhookDelivery] = []
    max_attempts = getattr(settings, "WEBHOOK_RETRY_MAX_ATTEMPTS", 5)

    for endpoint in endpoints:
        subscribed = endpoint.events or []
        if event_name not in subscribed and "*" not in subscribed:
            continue
        payload = build_consent_event_payload(event)
        delivery = WebhookDelivery.objects.create(
            company=event.company,
            endpoint=endpoint,
            event_type=event_name,
            payload=payload,
            signature="",
            status="pending",
            max_attempts=max_attempts,
        )
        deliver_webhook(delivery, http_post=http_post)
        deliveries.append(delivery)
    return deliveries


def process_due_retries(http_post=None) -> int:
    """Process all due retrying/pending webhook deliveries."""
    now = timezone.now()
    due = WebhookDelivery.objects.filter(
        status__in=["pending", "retrying"],
        next_retry_at__lte=now,
    ).select_related("endpoint")
    count = 0
    for delivery in due:
        if delivery.endpoint.is_active:
            deliver_webhook(delivery, http_post=http_post)
            count += 1
    return count
