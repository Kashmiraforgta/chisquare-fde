"""Ingest routes: single lead, bulk CSV, public webhook."""
from __future__ import annotations
import asyncio
import csv
import io
import logging
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from backend.core.models import IngestRequest
from backend.core.pipeline import run_pipeline

logger = logging.getLogger(__name__)
router = APIRouter()

VALID_SOURCES = {"email", "form", "dm", "transcript", "webhook", "csv"}
# Semaphore: max 3 concurrent LLM+enrichment calls for CSV batch
_csv_semaphore = asyncio.Semaphore(3)


@router.post("/api/ingest")
async def ingest_webhook(body: IngestRequest):
    """Public webhook endpoint — POST raw lead data."""
    try:
        result = await run_pipeline(
            raw_text=body.raw_text,
            source=body.source or "webhook",
            external_id=body.external_id,
        )
        return JSONResponse(status_code=201, content=result.model_dump())
    except Exception as exc:
        logger.exception("Pipeline error on /api/ingest")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/api/ingest/form")
async def ingest_form(
    raw_text: str = Form(...),
    source: str = Form("form"),
):
    """Single-lead web form submission."""
    if not raw_text.strip():
        raise HTTPException(status_code=400, detail="raw_text must be non-empty")
    source = source if source in VALID_SOURCES else "form"
    result = await run_pipeline(raw_text=raw_text, source=source)
    return JSONResponse(status_code=201, content=result.model_dump())


@router.post("/api/ingest/csv")
async def ingest_csv(file: UploadFile = File(...)):
    """Bulk CSV upload — columns: source, raw_text, [external_id]."""
    if not file.filename or not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Upload must be a .csv file")

    contents = await file.read()
    try:
        text = contents.decode("utf-8-sig")  # handle BOM
    except UnicodeDecodeError:
        text = contents.decode("latin-1")

    reader = csv.DictReader(io.StringIO(text))
    if reader.fieldnames is None:
        raise HTTPException(status_code=400, detail="CSV has no headers")

    fieldnames = [f.strip().lower() for f in reader.fieldnames]
    if "raw_text" not in fieldnames or "source" not in fieldnames:
        raise HTTPException(
            status_code=400,
            detail=f"CSV must have 'source' and 'raw_text' columns. Found: {reader.fieldnames}",
        )

    rows = list(reader)
    if not rows:
        raise HTTPException(status_code=400, detail="CSV file is empty")

    results = []

    async def process_row(idx: int, row: dict):
        raw = row.get("raw_text", "").strip()
        source = row.get("source", "csv").strip() or "csv"
        ext_id = row.get("external_id", "").strip() or None
        if not raw:
            return {
                "row": idx + 1,
                "status": "error",
                "error": "raw_text is empty",
                "external_id": ext_id,
            }
        async with _csv_semaphore:
            try:
                res = await run_pipeline(raw_text=raw, source=source, external_id=ext_id)
                return {
                    "row": idx + 1,
                    "lead_id": res.lead_id,
                    "status": res.status.value,
                    "external_id": ext_id,
                    "routing_reason": res.routing_reason,
                }
            except Exception as exc:
                logger.warning("CSV row %d failed: %s", idx + 1, exc)
                return {
                    "row": idx + 1,
                    "status": "error",
                    "error": str(exc)[:200],
                    "external_id": ext_id,
                }

    tasks = [process_row(i, row) for i, row in enumerate(rows)]
    results = await asyncio.gather(*tasks)

    succeeded = [r for r in results if r.get("status") != "error"]
    failed = [r for r in results if r.get("status") == "error"]

    return {
        "total": len(rows),
        "succeeded": len(succeeded),
        "failed": len(failed),
        "results": list(results),
    }
