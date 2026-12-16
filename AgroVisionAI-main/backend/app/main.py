"""AgroVision AI FastAPI Application Entrypoint."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import settings

app = FastAPI(
    title="AgroVision AI API",
    description=(
        "AI-Driven Crop Intelligence, Moisture Stress Detection & Smart Irrigation "
        "Advisory REST API supporting Sentinel-2 optical, Sentinel-1 SAR, CHIRPS, and ERA5-Land."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins if "*" not in settings.cors_origins else ["*"],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/")
def root() -> dict:
    return {
        "name": "AgroVision AI",
        "tagline": "From Satellite Intelligence to Smarter Irrigation.",
        "docs": "/docs",
        "health": "/api/health",
    }
