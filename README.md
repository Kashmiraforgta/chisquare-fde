# Lead Intake & Triage Pipeline

A B2B lead intake system: accepts messy inbound messages via web form, bulk CSV, or webhook → extracts structured data via LLM → enriches with live DNS/HTTP lookups → routes deterministically → queues borderline cases for human review → fires outbound webhook on qualification.

## Live URLs

> Fill in after deploying to Vercel:

- **Dashboard:** `https://<your-deployment>.vercel.app`
- **Webhook endpoint:** `https://<your-deployment>.vercel.app/api/ingest`

## Test the webhook (curl)

```bash
curl -X POST https://<your-deployment>.vercel.app/api/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "source": "email",
    "raw_text": "Hi, I'\''m Aarav from Northstar Robotics (northstar.ai). Need a custom workflow integration by next month, budget $12k. Reach me at aarav@northstar.ai"
  }'
```

Expected response `201 Created`:

```json
{
  "lead_id": "...",
  "status": "AUTO_QUALIFIED",
  "extracted": { "contact_name": "Aarav", "email": "aarav@northstar.ai", ... },
  "enrichment": { "domain_valid": true, "website_live": true, ... },
  "routing_reason": "Intent=SALES, confidence=0.95, contact present, business domain verified."
}
```

## Stack

| Layer | Choice | Why |
|---|---|---|
| Backend | FastAPI + Mangum on Vercel Python runtime | Async, type-safe, free tier |
| Database | Supabase (PostgreSQL) | Persistent, free tier, no connection pooler needed |
| LLM | Google Gemini 1.5 Flash | Free tier, fast, structured output |
| Frontend | Next.js 15 + Tailwind CSS | App Router, static shell + dynamic detail pages |

## Project structure

```
chisquare-fde/
├── api/
│   └── index.py          # Vercel Python entry point (re-exports FastAPI app)
├── backend/
│   ├── main.py           # FastAPI app, CORS, error handlers
│   ├── api/
│   │   ├── ingest.py     # POST /api/ingest, /api/ingest/form, /api/ingest/csv
│   │   ├── leads.py      # GET/POST /api/leads, review, retry-webhook, export
│   │   └── settings.py   # GET/POST /api/settings/webhook
│   ├── core/
│   │   ├── config.py     # Pydantic settings (lazy, env-based)
│   │   ├── models.py     # Pydantic models for all data shapes
│   │   ├── pipeline.py   # Main orchestrator: extract→enrich→triage→persist→webhook
│   │   └── utils.py      # Shared helper: db_row_to_response
│   └── services/
│       ├── llm.py        # Gemini extraction with retry + fallback
│       ├── enrichment.py # DNS/MX + live HTTP title fetch (SSRF-safe)
│       ├── triage.py     # Deterministic routing (no LLM for final status)
│       ├── database.py   # Supabase CRUD, deduplication
│       └── webhook.py    # Outbound webhook delivery + retry logging
├── frontend/
│   ├── app/
│   │   ├── dashboard/page.tsx   # Main intake + pipeline dashboard
│   │   └── lead/[id]/page.tsx   # Lead detail + audit trace + review
│   ├── components/              # StatusBadge, IntentBadge, ConfidenceBar,
│   │                            # IngestForm, CsvUpload, LeadTable, WebhookSettings
│   └── lib/
│       ├── api.ts               # Typed API client
│       └── types.ts             # Shared TypeScript types
├── supabase_schema.sql   # Run this once in Supabase SQL editor
├── vercel.json           # Build config: Python + Next.js on same deployment
├── DECISIONS.md          # Architecture decisions (required)
└── .env.example          # Template for environment variables
```

## Setup & deployment

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com)
2. Run `supabase_schema.sql` in the SQL editor
3. Copy your **Project URL** and **service_role key** (Settings → API)

### 2. Gemini API key

Get a free key at [aistudio.google.com](https://aistudio.google.com) → "Get API key"

### 3. Deploy to Vercel

```bash
# Install Vercel CLI if needed
npm i -g vercel

# From repo root:
vercel deploy
```

Set these environment variables in Vercel project settings → Environment Variables:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Your service role key |
| `GEMINI_API_KEY` | Your Gemini API key |
| `NEXT_PUBLIC_API_URL` | *(leave blank — same origin on Vercel)* |

### 4. Local development

Backend (port 8000):
```bash
cd backend
pip install -r requirements.txt
# Copy .env.example to .env and fill in values
uvicorn backend.main:app --reload --port 8000
```

Frontend (port 3000):
```bash
cd frontend
npm install
# Copy .env.local.example to .env.local
npm run dev
```

## CSV format

```csv
source,raw_text,external_id
email,"Hi I'm Aarav from Northstar Robotics (northstar.ai). Budget $12k. aarav@northstar.ai",ext-001
form,"BUY CHEAP FOLLOWERS NOW!!!",
dm,"looking for help with a billing bug, no email attached",ext-003
```

The dashboard has a "Download sample CSV" button for a prefilled template.

## Triage logic (deterministic — no LLM)

| Status | Conditions |
|---|---|
| `REJECTED` | intent=SPAM, gibberish, or no actionable business request |
| `AUTO_QUALIFIED` | intent=SALES/PARTNERSHIP, confidence≥0.75, contact present, valid non-free business email or live website |
| `NEEDS_REVIEW` | Everything else: low confidence, free email, SUPPORT intent, failed enrichment |

Reviewers can inspect raw text, edit extracted fields, then Approve (fires webhook) or Reject.
