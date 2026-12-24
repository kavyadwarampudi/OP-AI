"""One ASGI layer for production behaviour:
- an unhandled crash returns JSON (with CORS headers, because this sits INSIDE the CORS layer) instead of a bare 500
  that the browser misreports as a CORS error;
- every response carries safe default headers and an X-Request-ID that also appears in the logs;
- oversized request bodies are refused before any route reads them.
Pure ASGI (not BaseHTTPMiddleware) so streaming AI replies are never buffered."""
import logging
import re
import time
import uuid

from starlette.datastructures import MutableHeaders
from starlette.responses import JSONResponse

log = logging.getLogger("opai")

MAX_BODY = 3 * 1024 * 1024  # JSON only; files go straight to storage via signed URLs
QUIET = {"/health", "/ready"}
SAFE_ID = re.compile(r"[^A-Za-z0-9_.-]")
HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}


class Harden:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        raw = dict(scope["headers"])
        rid = SAFE_ID.sub("", raw.get(b"x-request-id", b"").decode("latin-1"))[:40] or uuid.uuid4().hex[:12]
        state = {"status": 0, "started": False}
        t0 = time.perf_counter()

        async def out(msg):
            if msg["type"] == "http.response.start":
                state["started"], state["status"] = True, msg["status"]
                h = MutableHeaders(scope=msg)
                for k, v in HEADERS.items():
                    h.setdefault(k, v)
                h["X-Request-ID"] = rid
                if "cache-control" not in h:
                    h["Cache-Control"] = "no-store"  # API answers are per-user; never let a proxy keep them
            await send(msg)

        cl = raw.get(b"content-length", b"")
        try:
            # KARNA embeds a 5 MiB file as base64 in JSON. Keep other routes at 3 MiB.
            upload = scope["method"] == "POST" and scope["path"] == "/karna/knowledge"
            limit = 7 * 1024 * 1024 if upload else MAX_BODY
            if cl.isdigit() and int(cl) > limit:
                await JSONResponse({"detail": "Request is too large.", "request_id": rid}, status_code=413)(scope, receive, out)
            else:
                await self.app(scope, receive, out)
        except Exception:
            log.exception("unhandled error rid=%s %s %s", rid, scope.get("method"), scope.get("path"))
            if state["started"]:
                raise  # headers already sent; cannot change the response
            await JSONResponse({"detail": "Something went wrong on our side. Please try again.", "request_id": rid}, status_code=500)(scope, receive, out)
        finally:
            if scope.get("path") not in QUIET:
                log.info("%s %s -> %s %.0fms rid=%s", scope.get("method"), scope.get("path"), state["status"], (time.perf_counter() - t0) * 1000, rid)
