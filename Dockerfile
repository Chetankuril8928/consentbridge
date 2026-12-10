FROM node:22-slim AS node_base

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_DEBUG=false

# Copy Node.js 22 runtime from official node image
COPY --from=node_base /usr/local/bin /usr/local/bin
COPY --from=node_base /usr/local/lib/node_modules /usr/local/lib/node_modules

RUN apt-get update && apt-get install -y --no-install-recommends \
    nginx \
    gettext-base \
    libpq-dev \
    gcc \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && rm -f /etc/nginx/sites-enabled/default

WORKDIR /app

# 1. Install backend Python dependencies
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

# 2. Install & build Next.js frontend with same-origin relative API/SDK paths
COPY frontend/package.json frontend/package-lock.json* /app/frontend/
RUN cd /app/frontend && npm install --no-audit --no-fund

COPY frontend /app/frontend
ENV NEXT_PUBLIC_API_BASE_URL=/api/v1 \
    NEXT_PUBLIC_SDK_URL=/sdk/consentbridge.js
RUN cd /app/frontend && npm run build

# 3. Copy backend, SDK, demo storefront, and Nginx startup config
COPY backend /app/backend
COPY sdk /app/sdk_dist
COPY demo-site /app/demo-site
COPY deploy/nginx.single.conf /etc/nginx/templates/default.conf.template
COPY deploy/start-single.sh /app/start-single.sh

RUN chmod +x /app/start-single.sh \
    && cd /app/backend \
    && DJANGO_SECRET_KEY=build-placeholder python manage.py collectstatic --noinput

EXPOSE 8080

CMD ["/app/start-single.sh"]
