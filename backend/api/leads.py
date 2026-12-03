"""Lead management routes: list, get, review, export, webhook retry."""
from __future__ import annotations
import csv
import io
import logging

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from backend.core.models import LeadStatus, ReviewAction
from backend.core.utils import db_row_to_response
from backend.services import database, webhook

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/api/leads")
async def list_leads(status: str = "ALL"):
    leads = await database.list_leads(status_filter=status)
    return {"leads": leads, "count": len(leads)}


@router.get("/api/leads/export/csv")
async def export_csv(status: str = "ALL"):
    """Must be declared BEFORE /api/leads/{lead_id} to avoid route shadowing."""
    leads = await database.list_leads(status_filter=status)

    output = io.StringIO()
    if leads:
        fieldnames = list(leads[0].keys())
        writer = csv.DictWriter(output, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(leads)
    else:
        output.write("No leads found\n")

    output.seek(0)
    filename = f"leads_{status.lower()}.csv"
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/api/leads/{lead_id}")
async def get_lead(lead_id: str):
    lead = await database.get_lead(lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead


@router.post("/api/leads/{lead_id}/review")
async def review_lead(lead_id: str, action: ReviewAction):
    lead = await database.get_lead(lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    current_status = LeadStatus(lead["status"])
    if current_status not in (LeadStatus.NEEDS_REVIEW, LeadStatus.AUTO_QUALIFIED):
        raise HTTPException(
            status_code=400,
            detail=f"Lead is already {current_status.value}, cannot review",
        )

    if action.action == "approve":
        new_status = LeadStatus.APPROVED
        routing_reason = "Manually approved by reviewer."
    elif action.action == "reject":
        new_status = LeadStatus.REJECTED
        routing_reason = "Manually rejected by reviewer."
    else:
        raise HTTPException(status_code=400, detail="action must be 'approve' or 'reject'")

    await database.update_lead_status(
        lead_id=lead_id,
        status=new_status,
        extracted=action.extracted,
        routing_reason=routing_reason,
    )

    if new_status == LeadStatus.APPROVED:
        updated = await database.get_lead(lead_id)
        if updated:
            payload = db_row_to_response(updated).model_dump()
            await webhook.deliver_webhook(lead_id, payload)

    updated = await database.get_lead(lead_id)
    return updated


@router.post("/api/leads/{lead_id}/retry-webhook")
async def retry_webhook(lead_id: str):
    lead = await database.get_lead(lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    status = LeadStatus(lead["status"])
    if status not in (LeadStatus.AUTO_QUALIFIED, LeadStatus.APPROVED):
        raise HTTPException(
            status_code=400,
            detail="Webhook retry only available for AUTO_QUALIFIED or APPROVED leads",
        )

    payload = db_row_to_response(lead).model_dump()
    success, response_text = await webhook.deliver_webhook(lead_id, payload)
    return {"success": success, "response": response_text}
