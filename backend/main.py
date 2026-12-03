"""FastAPI application entry point."""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.api import ingest, leads, settings as settings_router
from backend.core.config import settings

app = FastAPI(
    title="Lead Intake & Triage Pipeline",
    description="B2B lead ingestion, extraction, enrichment and triage.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ingest.router)
app.include_router(leads.router)
app.include_router(settings_router.router)


@app.get("/")
async def root():
    return {"status": "ok", "service": "Lead Intake & Triage Pipeline"}


@app.get("/api/health")
async def health():
    return {"status": "healthy"}


@app.exception_handler(422)
async def validation_exception_handler(request: Request, exc):
    from fastapi.exceptions import RequestValidationError
    if isinstance(exc, RequestValidationError):
        errors = exc.errors()
        # Check if raw_text is the issue
        for err in errors:
            if "raw_text" in str(err.get("loc", "")):
                return JSONResponse(
                    status_code=400,
                    content={
                        "error": "raw_text is required and must be a non-empty string",
                        "detail": errors,
                    },
                )
        return JSONResponse(status_code=422, content={"detail": errors})
    return JSONResponse(status_code=422, content={"detail": str(exc)})
