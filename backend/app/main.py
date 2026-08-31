from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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
# APP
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

ALLOWED_ORIGINS = [
    # Local development
    "http://localhost:5173",
    "http://127.0.0.1:5173",

    # Production Vercel domain
    "https://vyapar-ai-ruby.vercel.app",

    # Vercel project domain
    "https://vyapar-ai-tzzv.vercel.app",
]

# Vercel generated deployment URLs.
#
# Example:
# https://vyapar-iu1yo11hq-mrking7979s-projects.vercel.app
#
# Example:
# https://vyapar-lnw3ba2up-mrking7979s-projects.vercel.app
#
VERCEL_ORIGIN_REGEX = (
    r"^https://vyapar-[a-z0-9]+-mrking7979s-projects\.vercel\.app$"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=VERCEL_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# GOOGLE POPUP / COOP COMPATIBILITY
# ============================================================

@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)

    # Helps Google Identity Services popup communication.
    response.headers["Cross-Origin-Opener-Policy"] = (
        "same-origin-allow-popups"
    )

    return response


# ============================================================
# ROUTERS
# ============================================================

app.include_router(auth_router)
app.include_router(inventory_router)
app.include_router(customers_router)
app.include_router(suppliers_router)
app.include_router(billing_router)
app.include_router(dashboard_router)
app.include_router(reports_router)
app.include_router(ai_router)


# ============================================================
# ROOT
# ============================================================

@app.get("/")
async def root():
    return {
        "message": "VyaparAI Backend Running",
        "version": "1.0.0",
    }


# ============================================================
# HEALTH
# ============================================================

@app.get("/health")
async def health():
    return {
        "status": "healthy",
    }