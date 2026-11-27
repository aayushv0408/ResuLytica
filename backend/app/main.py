from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.logging import setup_logging, logger
from app.core.errors import TalentLensException
from app.db.session import engine
from app.db.base import Base
import app.db.models  # registers all 12 models

from app.api.v1.auth import router as auth_router
from app.api.v1.jobs import router as jobs_router
from app.api.v1.documents import router as documents_router
from app.api.v1.candidates import router as candidates_router
from app.api.v1.screening import router as screening_router
from app.api.v1.decisions import router as decisions_router
from app.api.v1.exports import router as exports_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Setup logging and ensure tables exist (for SQLite/dev)
    setup_logging()
    logger.info("Initializing TalentLens API application...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database schemas verified.")
    yield
    # Shutdown: Close database engine connections
    logger.info("Shutting down TalentLens API application...")
    await engine.dispose()


app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Global Exception Handler for Domain Exceptions
@app.exception_handler(TalentLensException)
async def talentlens_exception_handler(request: Request, exc: TalentLensException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": exc.error_code,
                "message": exc.detail,
                "extra": exc.extra,
            }
        },
    )


# Include API Routers under /api/v1/jobs prefix where appropriate
app.include_router(auth_router, prefix=settings.API_V1_STR)
app.include_router(jobs_router, prefix=settings.API_V1_STR)
app.include_router(documents_router, prefix=f"{settings.API_V1_STR}/jobs", tags=["Documents"])
app.include_router(candidates_router, prefix=f"{settings.API_V1_STR}/jobs", tags=["Candidates"])
app.include_router(screening_router, prefix=f"{settings.API_V1_STR}/jobs", tags=["Screening"])
app.include_router(decisions_router, prefix=f"{settings.API_V1_STR}/jobs", tags=["Decisions"])
app.include_router(exports_router, prefix=f"{settings.API_V1_STR}/jobs", tags=["Exports"])


@app.get("/health", tags=["Health"])
async def health_check():
    """Health check endpoint for container orchestrators."""
    return {
        "status": "healthy",
        "service": "talentlens-backend",
        "environment": settings.ENVIRONMENT,
    }
