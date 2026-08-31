from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from fastapi.staticfiles import StaticFiles

from app.config import settings

from app.routers.auth import router as auth_router
from app.routers.inventory import router as inventory_router
from app.routers.customers import router as customers_router
from app.routers.suppliers import router as suppliers_router
from app.routers.billing import router as billing_router
from app.routers.dashboard import router as dashboard_router
from app.routers.reports import router as reports_router
from app.routers.ai import router as ai_router


# ============================================================
# APPLICATION
# ============================================================

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)


# ============================================================
# CORS
# ============================================================
#
# Production is same-origin when using Docker:
#
#   React + FastAPI
#   same Render domain
#
# Therefore production does not depend on CORS.
#
# These localhost origins are kept for local development.
#

app.add_middleware(
    CORSMiddleware,

    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"],
)


# ============================================================
# API ROUTERS
# ============================================================

app.include_router(
    auth_router
)

app.include_router(
    inventory_router
)

app.include_router(
    customers_router
)

app.include_router(
    suppliers_router
)

app.include_router(
    billing_router
)

app.include_router(
    dashboard_router
)

app.include_router(
    reports_router
)

app.include_router(
    ai_router
)


# ============================================================
# HEALTH
# ============================================================

@app.get("/health")
async def health():
    return {
        "status": "healthy"
    }


# ============================================================
# ROOT
# ============================================================

@app.get("/")
async def root():
    return FileResponse(
        get_index_file()
    )


# ============================================================
# FRONTEND PATHS
# ============================================================

FRONTEND_DIST = (
    Path(__file__)
    .resolve()
    .parents[2]
    / "frontend"
    / "dist"
)


def get_index_file() -> str:
    index_file = (
        FRONTEND_DIST
        / "index.html"
    )

    if not index_file.exists():
        raise FileNotFoundError(
            "frontend/dist/index.html was not found. "
            "Run the frontend build before starting production."
        )

    return str(index_file)


# ============================================================
# STATIC ASSETS
# ============================================================

ASSETS_DIR = (
    FRONTEND_DIST
    / "assets"
)

if ASSETS_DIR.exists():

    app.mount(
        "/assets",
        StaticFiles(
            directory=str(
                ASSETS_DIR
            )
        ),
        name="assets",
    )


# ============================================================
# SPA FALLBACK
# ============================================================
#
# React Router routes such as:
#
#   /login
#   /register
#   /dashboard
#   /billing
#   /inventory
#
# are not backend routes.
#
# They must receive index.html.
#
# API routes are already registered above.
#

@app.get(
    "/{full_path:path}"
)
async def frontend_fallback(
    full_path: str,
):
    requested_file = (
        FRONTEND_DIST
        / full_path
    )

    if (
        requested_file.is_file()
        and FRONTEND_DIST in requested_file.parents
    ):
        return FileResponse(
            requested_file
        )

    return FileResponse(
        get_index_file()
    )
