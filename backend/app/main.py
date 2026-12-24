import html
import json
import os
import re
from fastapi import FastAPI, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse, HTMLResponse, RedirectResponse
from starlette.middleware.base import BaseHTTPMiddleware
from .config import ensure_jwt_secret, get_settings
from .db.database import Base, engine, get_db
from .models.models import Rewrite
from sqlalchemy.orm import Session
from .routes import auth, paraphrase, credits, webhook, history, voice, stats, tone_check

settings = get_settings()
ensure_jwt_secret(settings)

Base.metadata.create_all(bind=engine)

_docs_url = None if settings.production else "/docs"
_redoc_url = None if settings.production else "/redoc"
_openapi_url = None if settings.production else "/openapi.json"

app = FastAPI(
    title="ToneSwap API",
    version="1.0.0",
    docs_url=_docs_url,
    redoc_url=_redoc_url,
    openapi_url=_openapi_url,
)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=()"
        if settings.production:
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        # HTML always revalidates so it never points at hashed chunks a deploy
        # removed; hashed /assets/* never change.
        path = request.url.path
        ctype = response.headers.get("content-type", "")
        if path.startswith("/assets/"):
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        elif ctype.startswith("text/html"):
            response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        return response


class BodySizeLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length:
            if not content_length.isdigit():
                return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length"})
            if int(content_length) > 64_000:
                return JSONResponse(status_code=413, content={"detail": "Request body too large"})
        return await call_next(request)


app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(BodySizeLimitMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(paraphrase.router)
app.include_router(credits.router)
app.include_router(webhook.router)
app.include_router(history.router)
app.include_router(voice.router)
app.include_router(stats.router)
app.include_router(tone_check.router)

dist_dir = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "dist")
if os.path.isdir(dist_dir):
    app.mount("/assets", StaticFiles(directory=os.path.join(dist_dir, "assets")), name="assets")

    # Keep in step with the og-image ?v= in frontend/index.html (tests/test_site.py).
    OG_IMAGE_VERSION = 10

    # Unrendered app shell, written by frontend/prerender.mjs before it replaces
    # dist/index.html with the prerendered home page. Non-prerendered routes get
    # it so they do not flash the home page.
    spa_shell = os.path.join(dist_dir, "_shell.html")
    if not os.path.isfile(spa_shell):
        spa_shell = os.path.join(dist_dir, "index.html")

    # Every address the app answers, written by frontend/prerender.mjs. Reloaded
    # when the file changes, since a frontend-only deploy does not restart this
    # process. Without the file every address gets the app.
    routes_file = os.path.join(dist_dir, "_routes.json")
    _routes_cache: dict = {"mtime": None, "routes": None, "redirects": {}, "pages": set()}

    def _routes() -> dict:
        try:
            mtime = os.path.getmtime(routes_file)
        except OSError:
            return {"routes": None, "redirects": {}, "pages": set()}
        if _routes_cache["mtime"] != mtime:
            try:
                with open(routes_file) as f:
                    data = json.load(f)
                _routes_cache["routes"] = [re.compile("^" + re.sub(r":[^/]+", "[^/]+", r) + "$") for r in data["routes"]]
                _routes_cache["redirects"] = data.get("redirects", {})
            except (OSError, ValueError, KeyError):
                _routes_cache["routes"], _routes_cache["redirects"] = None, {}
            # Exact-case set: a disk check would match /Tone-Changer on
            # case-insensitive filesystems.
            _routes_cache["pages"] = {
                "/" + os.path.relpath(root, dist_dir).replace(os.sep, "/")
                for root, _dirs, names in os.walk(dist_dir)
                if "index.html" in names and root != dist_dir
            }
            _routes_cache["mtime"] = mtime
        return _routes_cache

    def _is_page(path: str) -> bool:
        known = _routes()
        if path in known["pages"]:
            return True
        return known["routes"] is None or any(r.match(path) for r in known["routes"])

    def _moved(target: str, request: Request):
        query = request.url.query
        return RedirectResponse(target + ("?" + query if query else ""), status_code=301)

    def _not_found():
        # The app shell renders the not-found page; mark it noindex.
        with open(spa_shell, "r") as f:
            content = f.read()
        content = re.sub(r'<meta name="robots"[^>]*>', '<meta name="robots" content="noindex,nofollow" />', content)
        content = re.sub(r'<link rel="canonical"[^>]*>\s*', "", content)
        content = re.sub(r"<title>[^<]*</title>", "<title>Page not found | ToneSwap</title>", content, count=1)
        return HTMLResponse(content, status_code=404)

    dist_root = os.path.realpath(dist_dir)

    def _dist_file(*parts: str):
        """A file under dist, or None. Never resolves outside it."""
        path = os.path.realpath(os.path.join(dist_root, *parts))
        if path.startswith(dist_root + os.sep) and os.path.isfile(path):
            return path
        return None

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str, request: Request, db: Session = Depends(get_db)):
        if full_path in ("index.html", "_shell.html"):
            return _moved("/", request)
        if full_path == "_routes.json":
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        static = _dist_file(full_path) if full_path else None
        if static:
            return FileResponse(static)
        if full_path == "api" or full_path.startswith("api/"):
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        # /tone-changer/ and /Tone-Changer are /tone-changer.
        if full_path.endswith("/") and full_path.strip("/") and _is_page("/" + full_path.strip("/")):
            return _moved("/" + full_path.strip("/"), request)
        if full_path != full_path.lower() and _is_page("/" + full_path.lower()) and not _is_page("/" + full_path):
            return _moved("/" + full_path.lower(), request)
        # "/" arrives as the empty path; serve the prerendered home page, not the shell.
        if full_path == "":
            return FileResponse(os.path.join(dist_dir, "index.html"))
        prerendered = _dist_file(full_path, "index.html") if full_path else None
        if prerendered:
            return FileResponse(prerendered)
        # Shared rewrites get their own OG tags for link previews.
        if full_path.startswith("share/"):
            token = full_path.split("/", 1)[1]
            if token:
                rewrite = db.query(Rewrite).filter(Rewrite.share_token == token).first()
                if rewrite:
                    title = f"Rewritten in {rewrite.tone} tone | ToneSwap"
                    preview = rewrite.rewritten_text[:200].replace("\n", " ")
                    description = html.escape(preview)
                    title_escaped = html.escape(title)
                    with open(spa_shell, "r") as f:
                        content = f.read()
                    content = re.sub(r'<meta\s+(property="og:|name="twitter:)[^>]*/?>\s*', '', content)
                    site = settings.site_url
                    og_tags = (
                        f'<meta property="og:title" content="{title_escaped}" />\n'
                        f'<meta property="og:description" content="{description}" />\n'
                        f'<meta property="og:type" content="article" />\n'
                        f'<meta property="og:url" content="{site}/{full_path}" />\n'
                        f'<meta property="og:image" content="{site}/og-image.png?v={OG_IMAGE_VERSION}" />\n'
                        f'<meta name="twitter:card" content="summary_large_image" />\n'
                        f'<meta name="twitter:title" content="{title_escaped}" />\n'
                        f'<meta name="twitter:description" content="{description}" />\n'
                        f'<meta name="twitter:image" content="{site}/og-image.png?v={OG_IMAGE_VERSION}" />\n'
                    )
                    content = content.replace("</head>", og_tags + "</head>", 1)
                    return HTMLResponse(content)
        # Client-side redirects from App.tsx, served as real 301s.
        redirects = _routes()["redirects"]
        if "/" + full_path in redirects:
            return _moved(redirects["/" + full_path], request)
        if _is_page("/" + full_path):
            return FileResponse(spa_shell)
        return _not_found()
