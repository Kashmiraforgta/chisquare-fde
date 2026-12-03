"""Live domain / email / website enrichment — no mocking."""
from __future__ import annotations
import logging
import re
from typing import Optional

import dns.resolver
import httpx

from backend.core.models import EnrichmentResult

logger = logging.getLogger(__name__)

FREE_EMAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com",
    "icloud.com", "protonmail.com", "aol.com", "zoho.com", "ymail.com",
    "mail.com", "inbox.com", "gmx.com", "proton.me", "pm.me",
    "tutanota.com", "fastmail.com", "hey.com", "rediffmail.com",
}

UNSAFE_URL_PATTERNS = re.compile(
    r"(localhost|127\.0\.0\.1|0\.0\.0\.0|::1|169\.254\.|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)",
    re.IGNORECASE,
)


def _extract_domain(email: Optional[str], company_domain: Optional[str]) -> Optional[str]:
    domain = company_domain
    if not domain and email and "@" in email:
        domain = email.split("@")[-1].lower().strip()
    if domain:
        # Strip protocol if someone pasted a full URL
        domain = re.sub(r"^https?://", "", domain).rstrip("/").lower()
        # Basic sanity: must have at least one dot
        if "." not in domain:
            return None
    return domain or None


def _check_mx(domain: str) -> bool:
    try:
        answers = dns.resolver.resolve(domain, "MX", lifetime=5.0)
        return len(answers) > 0
    except Exception:
        return False


def _check_a_record(domain: str) -> bool:
    try:
        answers = dns.resolver.resolve(domain, "A", lifetime=5.0)
        return len(answers) > 0
    except Exception:
        return False


async def _fetch_website(domain: str) -> tuple[Optional[int], Optional[str], Optional[str]]:
    """Return (status_code, page_title, error)."""
    url = f"https://{domain}"
    if UNSAFE_URL_PATTERNS.search(domain):
        return None, None, f"Blocked unsafe domain: {domain}"
    try:
        async with httpx.AsyncClient(
            follow_redirects=True,
            timeout=5.0,
            headers={"User-Agent": "LeadPipelineBot/1.0"},
        ) as client:
            resp = await client.get(url)
            status = resp.status_code
            title: Optional[str] = None
            # Extract <title>
            match = re.search(r"<title[^>]*>([^<]{1,200})</title>", resp.text, re.IGNORECASE)
            if match:
                title = match.group(1).strip()
            return status, title, None
    except httpx.TimeoutException:
        return None, None, f"Website {domain} timed out after 5s"
    except Exception as exc:
        return None, None, f"Website fetch error for {domain}: {str(exc)[:100]}"


async def enrich_lead(
    email: Optional[str],
    company_domain: Optional[str],
) -> EnrichmentResult:
    result = EnrichmentResult()
    domain = _extract_domain(email, company_domain)

    if not domain:
        result.enrichment_errors.append("No domain available to enrich")
        return result

    # 1. Free email check
    result.is_free_email = domain in FREE_EMAIL_DOMAINS

    # 2. DNS/MX validation
    has_mx = _check_mx(domain)
    has_a = _check_a_record(domain)
    result.domain_valid = has_mx or has_a

    if not result.domain_valid:
        result.enrichment_errors.append(f"No valid DNS records found for {domain}")

    # 3. Live website check
    status_code, title, error = await _fetch_website(domain)
    if error:
        result.enrichment_errors.append(error)
    else:
        result.website_status_code = status_code
        result.website_title = title
        result.website_live = status_code is not None and status_code < 400

    return result
