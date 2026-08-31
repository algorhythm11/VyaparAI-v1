# ============================================================
# STAGE 1 - BUILD REACT FRONTEND
# ============================================================

FROM node:22-alpine AS frontend-build

WORKDIR /app/frontend


# Copy dependency files first for better Docker caching.
COPY frontend/package*.json ./


RUN npm ci


# Copy frontend source.
COPY frontend/ ./


# Google Client ID is public client-side configuration.
ARG VITE_GOOGLE_CLIENT_ID

ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID


# IMPORTANT:
# Do NOT set VITE_API_URL in production.
#
# Axios automatically uses:
#
#   /api
#
# because frontend and backend share one domain.

RUN npm run build


# ============================================================
# STAGE 2 - PYTHON BACKEND
# ============================================================

FROM python:3.11-slim AS backend


WORKDIR /app


# Avoid Python cache files.
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1


# Backend dependencies.
COPY backend/requirements.txt ./backend/requirements.txt


RUN pip install \
    --no-cache-dir \
    -r backend/requirements.txt


# Copy backend.
COPY backend/ ./backend/


# Copy compiled React application.
COPY --from=frontend-build \
    /app/frontend/dist \
    /app/frontend/dist


WORKDIR /app/backend


# Render provides PORT.
#
# The shell expands ${PORT} at runtime.
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000}"]
