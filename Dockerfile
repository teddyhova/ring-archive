FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=10000
WORKDIR /app
COPY requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt && useradd --system --uid 10001 --no-create-home appuser
COPY archive_update.py records.json.gz ringside.js ringside.css event_cards.py event-cards.json event-data.js event-reader.js event-reader.css watch-sources.js match-chapters.js recommendations.js recommendations.css mass_media.js archive_theme.css archive_theme.js RING_ARCHIVE_v4.9.90_Public.html ring_archive_foundation.sqlite.gz server.py scalable_api.py host_app.py verify_release.py gunicorn.conf.py Dockerfile render.yaml .dockerignore .gitignore smoke_test.py DEPLOYMENT.md release_manifest.json /app/
RUN python event_cards.py && chmod -R a-w /app && python verify_release.py
USER 10001
EXPOSE 10000
CMD ["gunicorn","-c","gunicorn.conf.py","host_app:application"]
