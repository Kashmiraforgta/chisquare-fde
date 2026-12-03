"""
Vercel Python serverless entry point.
Vercel's Python runtime expects either a WSGI/ASGI `app` object or an HTTP
`handler` function in api/index.py.  We re-export the FastAPI app and also
wrap it with Mangum so it works in both Vercel (ASGI) and Lambda-compat runtimes.
"""
import sys
import os

# Put the repo root on sys.path so `backend.*` imports resolve correctly.
_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if _root not in sys.path:
    sys.path.insert(0, _root)

from backend.main import app  # noqa: F401 — Vercel picks up `app` directly

# Mangum handler for Lambda-compatible invocation (Vercel uses this internally)
from mangum import Mangum

handler = Mangum(app, lifespan="off")
