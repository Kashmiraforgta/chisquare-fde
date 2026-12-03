# Lead Intake & Triage Pipeline

A B2B lead intake system that accepts messy inbound messages, extracts structured data via LLM, enriches with live DNS/HTTP lookups, routes deterministically, and queues borderline cases for human review.

## Live URLs

- **Dashboard:** `https://<your-deployment>.vercel.app`
- **Webhook endpoint:** `https://<your-deployment>.vercel.app/api/ingest`

## Test the webhook

```bash
curl -X POST https://<your-deployment>.vercel.app/api/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "source": "email",
    "raw_text": "Hi, I'\''m Aarav from Northstar Robotics (northstar.ai). Need a custom workflow integration by next month, budget $12k. Reach me at aarav@northstar.ai"
  }'
```

## Stack

| Layer | Choice |
|---|---|
| Backend | FastAPI (Python) on Vercel serverless |
| Database | Supabase (PostgreSQL) |
| LLM | Google Gemini 1.5 Flash |
| Frontend | Next.js 15, Tailwind CSS |

## Setup

### 1. Supabase

Run `supabase_schema.sql` in your Supabase SQL editor.

### 2. Environment variables

Copy `.env.example` to `.env` and fill in:

```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
GEMINI_API_KEY=your-gemini-key
NEXT_PUBLIC_API_URL=https://your-deployment.vercel.app
```

In Vercel: add all four as project environment variables.

### 3. Deploy

```bash
vercel deploy
```

### 4. Local development

Backend:
```bash
cd backend
pip install -r requirements.txt
uvicorn backend.main:app --reload
```

Frontend:
```bash
cd frontend
npm install
npm run dev
```

## Architecture

```
Ingest (form / CSV / webhook)
  └─ LLM extraction (Gemini 1.5 Flash, Pydantic validation, retry)
       └─ Live enrichment (DNS/MX + HTTP title fetch, 5s timeout)
            └─ Deterministic triage
                 ├─ AUTO_QUALIFIED → persist + fire outbound webhook
                 ├─ NEEDS_REVIEW  → persist + human review queue
                 └─ REJECTED      → persist
```

## CSV format

```csv
source,raw_text,external_id
email,"Hi I'm Aarav from Northstar Robotics...",ext-001
form,"BUY CHEAP FOLLOWERS NOW!!!",
```

`external_id` is optional. The download button on the UI provides a sample CSV.
