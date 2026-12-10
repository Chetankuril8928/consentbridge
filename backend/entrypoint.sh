#!/bin/sh
set -e

python manage.py migrate --noinput
python manage.py seed_demo

if [ "${DJANGO_DEBUG}" = "true" ]; then
  exec python manage.py runserver 0.0.0.0:8000
else
  exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3 --timeout 60
fi
