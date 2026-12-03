# Engineering Decisions

## Architecture overview

FastAPI on Vercel serverless functions handles all `/api/*` routes. Next.js frontend is co-deployed on the same Vercel project — the `vercel.json` routes `/api/*` to the Python runtime and everything else to the Next.js build. Supabase provides PostgreSQL with no connection pooling needed at this scale. Gemini 1.5 Flash is free-tier, low-latency, and handles structured extraction well via a strict prompt.

---

## 1. Batch CSV concurrency & rate limits

**Decision:** `asyncio.Semaphore(3)` limits concurrent LLM+enrichment calls to 3 at a time. All rows run as async tasks via `asyncio.gather`, so the total batch still completes in `ceil(n/3)` rounds rather than sequentially.

**Why 3:** Gemini's free tier allows ~15 RPM. With an average pipeline time of ~3s per lead (LLM + DNS + HTTP), 3 concurrent calls keeps us at ~12 RPM — just under the limit. This is adjustable via the semaphore value.

**Partial failures:** Each row is wrapped in a try/except that catches all exceptions and returns `{"status": "error", "error": "..."}` for that row without aborting others. The response always includes `succeeded`, `failed`, and a per-row `results` array so the UI can show exactly which rows failed and why.

---

## 2. Deduplication strategy

**Decision:** Exact `raw_text` match in Postgres (hash index on `raw_text`). If an identical string arrives again via any channel, the pipeline returns the existing lead's data immediately without re-running LLM or enrichment.

**Trade-off:** This catches copy-paste duplicates and retry storms but won't catch near-duplicates (e.g., same lead with an extra space). A fuzzy approach (MinHash, pg_trgm similarity) would be more robust but adds latency and complexity that isn't justified at this stage. The dedup check takes ~1ms against the hash index.

**Webhook dedup:** The public endpoint is stateless, so a caller hitting it twice with the same body gets the same `lead_id` back — which is the correct idempotent behavior.

---

## 3. LLM reliability

**Decision:** Three-layer defence:
1. **Prompt discipline** — the system prompt instructs the model to return only valid JSON with no markdown fences, explicit null for missing values, and bounded enum strings.
2. **Parser resilience** — the response parser strips markdown code fences and falls back to regex extraction of the first `{...}` block before giving up on JSON parsing.
3. **Retry + fallback** — on parse failure or provider error, the call retries up to 2 more times. If all attempts fail, the pipeline returns a minimal `ExtractedLead` with `confidence_score=0.0` and routes the lead to `NEEDS_REVIEW` rather than dropping it.

Provider timeouts are caught by `httpx`'s timeout on the Gemini SDK's underlying transport and trigger the same retry path.

---

## 4. API security & input hardening

**Keys:** All secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) live in Vercel environment variables, never in the frontend bundle or committed to source. `NEXT_PUBLIC_API_URL` is the only public env var.

**CSV payloads:** Headers are validated against the required `source` and `raw_text` columns before any rows are processed. Each `raw_text` value is checked for non-empty string before hitting the LLM. Malformed rows return structured errors, not 500s.

**URL safety in enrichment:** Before making any HTTP request to a company domain, the enrichment service runs the domain against a blocklist regex that rejects localhost, loopback addresses (127.x, ::1), link-local (169.254.x), and RFC-1918 private ranges (10.x, 172.16-31.x, 192.168.x). This prevents SSRF via crafted company domains. `httpx` enforces a hard 5-second timeout.

**Webhook input:** Pydantic validates the request body on `/api/ingest`. Missing or non-string `raw_text` returns a 400 with a clear JSON error — the 422 handler is overridden to produce consistent 400s for `raw_text`-specific failures.

---

## Real bug encountered & fixed

**Problem:** Gemini sometimes returns its JSON inside a markdown code fence (` ```json ... ``` `), which caused `json.loads` to fail on every response during initial testing — 100% of calls ended up in the fallback path.

**Fix:** Added a pre-processing step in `_parse_llm_json` that strips leading ` ```json ` and trailing ` ``` ` before attempting to parse. Added a secondary fallback using `re.search(r"\{.*\}", text, re.DOTALL)` to extract the first JSON object if the full string still fails to parse. After this fix, extraction succeeds on the first attempt >95% of the time.

---

## What I'd harden with two more weeks

1. **Fuzzy deduplication** using `pg_trgm` similarity scoring — catches leads that are the same inquiry re-submitted with minor rewording.
2. **Rate limit middleware** on `/api/ingest` — per-IP token bucket (via Upstash Redis) to prevent abuse of the open public endpoint, which currently has no throttling.
