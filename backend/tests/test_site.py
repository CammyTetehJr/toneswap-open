import json
import os
import re
import shutil
from pathlib import Path

import pytest

from app import main
from app.models.models import Rewrite, User

ROOT = Path(__file__).resolve().parents[2]
DIST = ROOT / "frontend" / "dist"

pytestmark = pytest.mark.skipif(
    not (DIST / "index.html").is_file(), reason="frontend/dist is not built"
)


@pytest.fixture
def get(client):
    return lambda path: client.get(path, follow_redirects=False)


@pytest.mark.parametrize(
    "path",
    [
        "/this-page-does-not-exist",
        "/blog/no-such-post",
        "/rewrite/nothing",
        "/tone-changer/extra",
    ],
)
def test_unknown_page_is_a_noindex_404(get, path):
    r = get(path)
    assert r.status_code == 404
    assert 'content="noindex,nofollow"' in r.text
    assert 'rel="canonical"' not in r.text
    assert "Page not found" in r.text


def test_unknown_api_path_is_a_json_404(get):
    r = get("/api/no-such-endpoint")
    assert r.status_code == 404
    assert r.headers["content-type"].startswith("application/json")


@pytest.mark.parametrize("path", ["/_routes.json", "/assets/no-such-chunk.js"])
def test_internal_and_missing_files_are_404(get, path):
    assert get(path).status_code == 404


@pytest.mark.parametrize(
    "path, target",
    [
        ("/tone-changer/", "/tone-changer"),
        ("/Tone-Changer", "/tone-changer"),
        ("/BLOG/change-tone-guide", "/blog/change-tone-guide"),
        ("/index.html", "/"),
        ("/_shell.html", "/"),
        ("/dashboard/", "/dashboard"),
        ("/tone-changer/?utm_source=reddit", "/tone-changer?utm_source=reddit"),
    ],
)
def test_duplicate_addresses_redirect_to_one(get, path, target):
    r = get(path)
    assert r.status_code == 301
    assert r.headers["location"] == target


@pytest.mark.parametrize(
    "path",
    [
        "/",
        "/tone-changer",
        "/blog/change-tone-guide",
        "/pricing",
        "/dashboard",
        "/history",
        "/auth",
        "/settings",
        "/voice",
        "/share/abc123",
        "/voice/share/tok",
        "/reset-password?token=x",
        "/forgot-password",
        "/dashboard?sub=success",
    ],
)
def test_pages_and_app_routes_load(get, path):
    r = get(path)
    assert r.status_code == 200
    assert "<html" in r.text


@pytest.mark.parametrize(
    "path",
    [
        "/robots.txt",
        "/sitemap.xml",
        "/llms.txt",
        "/favicon.svg",
        "/og-image.png",
        "/site.webmanifest",
    ],
)
def test_static_files_load(get, path):
    assert get(path).status_code == 200


def test_home_is_prerendered_and_app_routes_get_the_shell(get):
    assert 'data-prerendered-path="/"' in get("/").text
    assert 'data-prerendered-path="/"' not in get("/dashboard").text


def test_shared_rewrite_preview_uses_the_current_og_image(db, get):
    user = User(email="share@test.local", password_hash="x")
    db.add(user)
    db.flush()
    db.add(
        Rewrite(
            user_id=user.id,
            original_text="draft",
            rewritten_text="A rewrite worth sharing.",
            tone="friendly",
            word_count=4,
            share_token="tok123",
        )
    )
    db.commit()
    home = re.search(r"og-image\.png\?v=\d+", get("/").text).group()
    page = get("/share/tok123").text
    assert "A rewrite worth sharing." in page
    assert set(re.findall(r"og-image\.png\?v=\d+", page)) == {home}


def sent_links():
    link = re.compile(
        r"(?:SITE_URL\}|_site\(\)\}|site_url\}|%VITE_SITE_URL%)(/[\w/.-]*)"
    )
    sources = [ROOT / "frontend/index.html", ROOT / "frontend/public/llms.txt"]
    for folder in ("backend/app", "frontend/src"):
        sources += [
            p
            for p in (ROOT / folder).rglob("*")
            if p.is_file() and "__pycache__" not in p.parts
        ]
    paths = set()
    for source in sources:
        for path in link.findall(source.read_text(errors="ignore")):
            path = path.rstrip(".,") or "/"
            # Prefixes like "/share/" get a token appended at send time.
            if not path.startswith("/api") and not path.endswith("/"):
                paths.add(path)
    return sorted(paths)


def test_every_link_we_send_people_resolves(get):
    links = sent_links()
    assert len(links) > 20
    broken = [p for p in links if get(p).status_code not in (200, 301)]
    assert broken == []


def test_rebuilt_route_list_is_picked_up_without_restart(get, monkeypatch, tmp_path):
    routes_file = tmp_path / "_routes.json"
    shutil.copy(DIST / "_routes.json", routes_file)
    monkeypatch.setattr(main, "routes_file", str(routes_file))
    assert get("/brand-new-app-page").status_code == 404

    data = json.loads(routes_file.read_text())
    data["routes"].append("/brand-new-app-page")
    data["redirects"]["/old-name"] = "/brand-new-app-page"
    routes_file.write_text(json.dumps(data))
    mtime = routes_file.stat().st_mtime + 5
    os.utime(routes_file, (mtime, mtime))

    assert get("/brand-new-app-page").status_code == 200
    r = get("/old-name")
    assert r.status_code == 301
    assert r.headers["location"] == "/brand-new-app-page"


def test_sitemap_dates_every_page(get):
    sitemap = get("/sitemap.xml").text
    assert sitemap.count("<loc>") > 20
    assert sitemap.count("<lastmod>") == sitemap.count("<loc>")


@pytest.mark.parametrize(
    "path",
    [
        "/..%2f..%2fbackend%2frequirements.txt",
        "/%2e%2e/%2e%2e/backend/requirements.txt",
        "/" + str(Path(__file__).parents[1] / "requirements.txt"),
    ],
)
def test_files_outside_dist_are_not_served(get, path):
    r = get(path)
    assert "fastapi" not in r.text
