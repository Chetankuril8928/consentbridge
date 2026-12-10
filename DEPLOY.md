# Deploying ConsentBridge Behind HTTPS

ConsentBridge now includes a **single-container setup** ([Dockerfile](Dockerfile) + [railway.json](railway.json) + [render.yaml](render.yaml)) that runs Next.js, Django, the JS SDK, and the Demo Storefront behind one HTTPS URL—so you **do not** need to configure separate frontend/backend domains, CORS, or cross-domain cookies.

---

## Option 1: Easiest — Deploy on Railway (1 App + PostgreSQL)

1. Push the `consentbridge` folder to a GitHub repository.
2. In [Railway](https://railway.app), click **New Project** -> **Add PostgreSQL**.
3. In the same project, click **New** -> **GitHub Repo** -> select your repo (leave **Root Directory** empty; `railway.json` automatically builds the root `Dockerfile`).
4. Add **2 variables** on the app service:
   - `DATABASE_URL`: click **Add Reference** -> select `DATABASE_URL` from PostgreSQL.
   - `DJANGO_SECRET_KEY`: any random long string.
5. In **Settings -> Networking**, click **Generate Domain**.

That's it! Everything runs on your single `https://...up.railway.app` URL:
- Website & Consoles: `https://your-app.up.railway.app/`
- Admin Sign-In: `https://your-app.up.railway.app/login`
- Demo Storefront: `https://your-app.up.railway.app/demo/`
- Embeddable SDK: `https://your-app.up.railway.app/sdk/consentbridge.js`
- Health Check: `https://your-app.up.railway.app/health/`

---

## Option 2: Deploy on Render (1 Blueprint)

1. Push `consentbridge` to GitHub.
2. In Render, click **New -> Blueprint** and select the repository (`render.yaml` creates PostgreSQL + the web service automatically).

---

## Option 3: Single Linux VPS with Docker + Caddy (Automatic HTTPS)

1. Point DNS `app.yourdomain.com`, `api.yourdomain.com`, and `demo.yourdomain.com` to your server.
2. Copy `.env.prod.example` to `.env.prod` and fill in your domains, `DJANGO_SECRET_KEY`, and `POSTGRES_PASSWORD`.
3. Run:
   ```bash
   docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
   ```
