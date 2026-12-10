#!/bin/sh
set -e

export PORT="${PORT:-8080}"

if [ -z "${DJANGO_SECRET_KEY}" ]; then
  if [ ! -f /tmp/.django_secret ]; then
    python -c "import secrets; print(secrets.token_urlsafe(48))" > /tmp/.django_secret
  fi
  export DJANGO_SECRET_KEY="$(cat /tmp/.django_secret)"
fi

cd /app/backend
python manage.py migrate --noinput
python manage.py seed_demo

gunicorn config.wsgi:application \
  --bind 127.0.0.1:8000 \
  --workers 2 \
  --timeout 60 \
  --daemon

cd /app/frontend
PORT=3000 HOSTNAME=127.0.0.1 npm run start &

envsubst '${PORT}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf
exec nginx -g "daemon off;"
