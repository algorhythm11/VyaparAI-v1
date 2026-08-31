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

# Stable production frontend
PRODUCTION_FRONTEND = (
    "https://vyapar-ai-ruby.vercel.app"
)

# Vercel deployment / main-branch URLs
VERCEL_FRONTEND_ORIGINS = [
    PRODUCTION_FRONTEND,
    "https://vyapar-ai-git-main-mrking7979s-projects.vercel.app",
    "https://vyapar-iu1yo11hq-mrking7979s-projects.vercel.app",
]

# Local development
LOCAL_FRONTEND_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

ALLOWED_ORIGINS = (
    VERCEL_FRONTEND_ORIGINS
    + LOCAL_FRONTEND_ORIGINS
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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
