# ConsentBridge

Multi-tenant Consent Management Platform built with **Next.js (App Router, TypeScript, Tailwind CSS)**, **Django & Django REST Framework**, **PostgreSQL**, a zero-dependency **JavaScript Consent Widget SDK**, and an interactive **Demo Shop**.

> **Important Notice:** Demo companies and records seeded in this environment are clearly labeled **"Demo data"** and are not real customer deployments. ConsentBridge provides consent recordkeeping and technical workflow infrastructure; organizations remain responsible for their own legal and regulatory determinations.

## Architecture

```text
consentbridge/
  backend/      Django + DRF API, multi-tenant models, HMAC webhook queue, CSV/PDF reports
  frontend/     Next.js corporate website (10 pages), onboarding, Admin/Super Admin/Principal portals
  sdk/          Zero-framework embeddable JavaScript consent widget
  demo-site/    External sample storefront embedding the ConsentBridge widget
  docker-compose.yml
  .env.example
```

## Quick Start (One Command)

Using Docker Compose (PostgreSQL, Mailpit, Django API, Next.js, Demo Storefront):

```bash
docker compose up --build
```

Or on Windows without Docker (uses SQLite + pre-installed `.venv` + Next.js + Demo Storefront):

```powershell
.\start-local.ps1
```

Services started:
- **ConsentBridge Web & Consoles:** http://localhost:3000
- **Django REST API & SDK:** http://localhost:8000/api/v1/ (SDK at http://localhost:8000/sdk/consentbridge.js)
- **Demo Storefront (External Widget Consumer):** http://localhost:3001
- **Local Mail Catcher (Mailpit UI):** http://localhost:8025

## Local Development (Without Docker)

### 1. Backend (Django + SQLite fallback or PostgreSQL)

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 8000
```

Run automated tests (including cross-tenant isolation coverage for every endpoint):

```bash
python manage.py test
```

### 2. Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

### 3. Demo Storefront

Serve `demo-site/` with any static server (e.g., `npx serve demo-site -l 3001` or `python -m http.server 3001 --directory demo-site`).

## Demo Accounts (Seeded by `seed_demo`)

All seeded accounts use password: `DemoPassword!2026` (change immediately in any non-demo deployment).

| Role | Tenant | Email | Notes |
| --- | --- | --- | --- |
| Super Admin | Platform | `superadmin@consentbridge.io` | Cross-tenant governance & telemetry |
| Admin | RetailMart *(Demo data)* | `admin@retailmart.demo` | E-commerce tenant admin |
| Compliance Manager | RetailMart *(Demo data)* | `compliance@retailmart.demo` | Purposes, notices, reports |
| Viewer | RetailMart *(Demo data)* | `viewer@retailmart.demo` | Read-only access |
| Admin | MediCare Plus *(Demo data)* | `admin@medicareplus.demo` | Healthcare tenant admin |
| Admin | EduSmart *(Demo data)* | `admin@edusmart.demo` | Education tenant admin |

### Demo Data Principal Self-Service Sign-In

Visit http://localhost:3000/portal and request a magic sign-in link for a seeded principal email (e.g., `ananya.sharma@example.demo` on RetailMart), or inspect the verification link printed in Mailpit (`http://localhost:8025`) or the backend console output in local dev.

## Key Security & Compliance Engineering Controls

- **Strict Tenant Isolation:** Every tenant-owned model carries a `company` foreign key and passes through `TenantScopedMixin` / `TenantAPIView` filters. Cross-tenant access is verified by automated tests on every API endpoint.
- **Session & CSRF Auth:** Server-side Django sessions stored in `HttpOnly` cookies with `CSRF` protection and Argon2 password hashing (where `argon2-cffi` is installed, falling back safely to Django defaults).
- **Publishable vs. Secret API Keys:** Browser widget requests use `pk_...` keys restricted to registered `allowed_origins`. Server-to-server keys (`sk_...`) are displayed once at creation and stored solely as SHA-256 hashes.
- **Immutable Notice Versions:** Once a `NoticeVersion` is published, edits are rejected; changes require publishing a new incremented version.
- **Append-Only Consent History & Audit Trail:** Every grant, refusal, and withdrawal writes an immutable `ConsentEvent` and `AuditLog` entry with timestamp, actor, notice version, and legal basis.
- **Signed Webhooks & Database Retry Queue:** Outbound webhooks include `X-ConsentBridge-Signature` (`t=...,v1=...` HMAC-SHA256) and retry with exponential back-off from a database-backed `WebhookDelivery` queue.
