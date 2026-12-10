# ConsentBridge API Documentation

Base URL (local): `http://localhost:8000`  
API v1 Prefix: `/api/v1/`

---

## 1. Root, Health & SDK

| Method | Path | Description | Auth |
| --- | --- | --- | --- |
| `GET` | `/` | API service status & endpoint index | Public |
| `GET` | `/health/` | Health check (`{"status": "ok", "service": "consentbridge-api"}`) | Public |
| `GET` | `/sdk/consentbridge.js` | Embeddable Shadow-DOM JavaScript widget SDK | Public |

---

## 2. Authentication Methods

1. **Publishable Key (`pk_...`)** — For browser/widget requests (`GET /api/v1/public/widget-config/`, `POST /api/v1/public/consents/`).
   - Header: `X-ConsentBridge-Key: pk_...`
   - Origin-checked against `allowed_origins` registered on the key.
2. **Secret Key (`sk_...`)** — For server-to-server requests (`GET /api/v1/public/server/consents/`, `POST /api/v1/public/consents/`).
   - Header: `Authorization: Bearer sk_...` or `X-ConsentBridge-Secret: sk_...`
3. **Session + CSRF** — For Company Admin / Compliance / Viewer / Super Admin consoles.
   - Fetch CSRF cookie from `GET /api/v1/auth/csrf/`, then pass `X-CSRFToken` on state-changing requests with session cookies.
4. **Data Principal Portal Session** — Passwordless magic-link verification sets a portal session for `/api/v1/portal/...`.

---

## 3. Public Integration APIs (External Websites & Backends)

### `GET /api/v1/public/widget-config/`
Fetches the active published privacy notice, purposes, and existing consent decisions for a user.
- **Headers:** `X-ConsentBridge-Key: pk_...`
- **Query Params:**
  - `external_ref` *(optional)*: Your application's user/customer ID.
- **Response (`200 OK`):**
  ```json
  {
    "company": { "name": "RetailMart", "slug": "retailmart", "dpo_email": "dpo@retailmart.demo", "is_demo": true },
    "notice": { "id": "...", "title": "...", "version_number": 1, "summary": "...", "body": "...", "published_at": "..." },
    "purposes": [ ... ],
    "existing_decisions": {
      "marketing_emails": { "status": "granted", "updated_at": "2026-12-10T..." }
    }
  }
  ```

### `POST /api/v1/public/consents/`
Records consent decisions from either the browser widget or a custom UI/backend.
- **Headers:** `X-ConsentBridge-Key: pk_...` (or `Authorization: Bearer sk_...`)
- **Request Body:**
  ```json
  {
    "external_ref": "CUST-1001",
    "email": "user@example.com",
    "full_name": "Jane Doe",
    "notice_version_id": "optional-uuid",
    "decisions": [
      { "purpose_code": "marketing_emails", "status": "granted" },
      { "purpose_code": "analytics", "status": "refused" }
    ]
  }
  ```
  - `status` must be one of: `"granted"`, `"refused"`, `"withdrawn"`.
- **Response (`201 Created`):** Returns `principal`, `notice_version_number`, and `records`.

### `GET /api/v1/public/server/consents/`
Server-to-server lookup of a user's current consent records.
- **Headers:** `Authorization: Bearer sk_...` (or `X-ConsentBridge-Secret: sk_...`)
- **Query Params:** `external_ref` *(required)*
- **Response (`200 OK`):**
  ```json
  {
    "company_slug": "retailmart",
    "external_ref": "CUST-1001",
    "email": "user@example.com",
    "records": [ ... ]
  }
  ```

### `POST /api/v1/public/contact/`
Submits a public contact inquiry from the marketing website.
- **Auth:** Public (rate-limited)
- **Request Body:**
  ```json
  {
    "name": "Aarav Nair",
    "email": "aarav@company.com",
    "organization": "Acme Retail Pvt Ltd",
    "topic": "Product Walkthrough",
    "message": "Share your architecture questions..."
  }
  ```
- **Response (`201 Created`):** Returns the saved inquiry (`id`, `name`, `email`, `organization`, `topic`, `message`, `created_at`).

---

## 4. Auth & Onboarding

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/auth/csrf/` | Set CSRF cookie |
| `POST` | `/api/v1/auth/login/` | Sign in (`email`, `password`) |
| `POST` | `/api/v1/auth/logout/` | Sign out |
| `GET` | `/api/v1/auth/me/` | Current authenticated user & company |
| `POST` | `/api/v1/auth/password-reset/` | Request password reset link (`email`) |
| `POST` | `/api/v1/auth/password-reset/confirm/` | Confirm reset (`uid`, `token`, `new_password`) |
| `POST` | `/api/v1/onboarding/` | Self-serve company + admin account creation (`company_name`, `industry`, `domain`, `dpo_name`, `dpo_email`, `plan`, `admin_name`, `admin_email`, `password`, `allowed_origins`) |

---

## 5. Tenant Admin & Compliance APIs

All endpoints below are tenant-scoped to the authenticated user's company.

### Company & Dashboard
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` / `PATCH` | `/api/v1/company/` | View or update company profile |
| `GET` | `/api/v1/dashboard/summary/` | Consent metrics & overview |

### Purposes
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` / `POST` | `/api/v1/purposes/` | List or create purposes (`code`, `title`, `description`, `data_categories`, `legal_basis`, `retention_days`, `is_active`) |
| `GET` / `PATCH` / `DELETE` | `/api/v1/purposes/{id}/` | Retrieve, update, or delete a purpose |

### Notice Versions
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` / `POST` | `/api/v1/notices/` | List or create draft notice (`title`, `summary`, `body`, `purpose_ids`) |
| `GET` / `PATCH` / `DELETE` | `/api/v1/notices/{id}/` | Retrieve, update (draft only), or delete a notice |
| `POST` | `/api/v1/notices/{id}/publish/` | Publish a draft notice (becomes immutable with incremented `version_number`) |

### Consents, Events & Reports
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/consents/` | List current consent records |
| `GET` | `/api/v1/consents/{id}/` | Retrieve a consent record |
| `GET` | `/api/v1/consent-events/` | Append-only consent event history |
| `GET` | `/api/v1/audit-logs/` | Tenant audit log entries |
| `GET` | `/api/v1/reports/consents.csv` | Export consent report as CSV |
| `GET` | `/api/v1/reports/consents.pdf` | Export consent report as PDF |

### API Keys & Team
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` / `POST` | `/api/v1/api-keys/` | List or create API key (`name`, `key_type`: `"publishable"` \| `"secret"`, `allowed_origins`) |
| `GET` / `PATCH` / `DELETE` | `/api/v1/api-keys/{id}/` | Manage API key (`allowed_origins`, `is_active`) |
| `GET` / `POST` | `/api/v1/team/` | List or invite team members (`email`, `full_name`, `role`: `"admin"` \| `"compliance_manager"` \| `"viewer"`, `password`) |
| `GET` / `PATCH` / `DELETE` | `/api/v1/team/{id}/` | Update or remove team member |

### Webhooks
Supported events: `"consent.granted"`, `"consent.refused"`, `"consent.withdrawn"`, `"consent.renewed"`, `"*"`.  
Outbound requests include `X-ConsentBridge-Signature: t=<timestamp>,v1=<hmac_sha256_hex>`.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` / `POST` | `/api/v1/webhooks/` | List or create webhook endpoint (`url`, `description`, `events`, `is_active`) |
| `GET` / `PATCH` / `DELETE` | `/api/v1/webhooks/{id}/` | Update or delete webhook endpoint |
| `POST` | `/api/v1/webhooks/{id}/test/` | Send a `consent.test` delivery |
| `POST` | `/api/v1/webhooks/{id}/rotate_secret/` | Rotate signing secret (returned once as `signing_secret_once`) |
| `GET` | `/api/v1/webhook-deliveries/` | List webhook delivery attempts & statuses |
| `POST` | `/api/v1/webhook-deliveries/{id}/retry/` | Retry a failed/pending delivery |

---

## 6. Data Principal Self-Service Portal APIs

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/portal/companies/` | List companies available for portal sign-in |
| `POST` | `/api/v1/portal/magic-link/` | Request magic link (`company_slug`, `email`) |
| `POST` | `/api/v1/portal/verify/` | Verify magic-link token (`token`) |
| `GET` | `/api/v1/portal/consents/` | View the principal's consent records |
| `POST` | `/api/v1/portal/consents/update/` | Update consent decisions from portal |
| `POST` | `/api/v1/portal/logout/` | End portal session |

---

## 7. Super Admin APIs

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/super-admin/overview/` | Platform-wide telemetry & counts |
| `GET` | `/api/v1/super-admin/companies/` | List/retrieve all tenant companies |
| `GET` | `/api/v1/super-admin/audit-logs/` | Cross-tenant audit logs |
