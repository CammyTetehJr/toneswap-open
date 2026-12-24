"""Standalone HTML pages the backend serves itself (email change confirmation,
digest unsubscribe): links people open from an email, outside the React app.
"""
from __future__ import annotations

import html

from ..config import get_settings

# Same mark as frontend/src/components/ui/Logo.tsx; colours come from CSS so it
# follows the theme.
_MARK = (
    '<svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">'
    '<path class="tile" d="M16 0C24.6 0 28.4 0 30.2 1.8C32 3.6 32 7.4 32 16C32 24.6 32 28.4 30.2 30.2C28.4 32 24.6 32 16 32C7.4 32 3.6 32 1.8 30.2C0 28.4 0 24.6 0 16C0 7.4 0 3.6 1.8 1.8C3.6 0 7.4 0 16 0Z"/>'
    '<rect class="stroke" x="6" y="8" width="20" height="6" rx="1.5" opacity="0.2"/>'
    '<rect class="strike" x="6" y="10" width="20" height="2"/>'
    '<rect class="stroke" x="6" y="18" width="12" height="6" rx="1.5"/>'
    '<rect class="stroke" x="20" y="16" width="2" height="10" rx="1"/>'
    "</svg>"
)

_CSS = """
:root { --bg: #FFFFFF; --text: #0B0C0D; --muted: #6B6F76; --border: #E6E6E8; --redline: #B3402F; color-scheme: light dark; }
@media (prefers-color-scheme: dark) { :root { --bg: #0F1011; --text: #F7F8F8; --muted: #8A8F98; --border: #232529; --redline: #D4573F; } }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: var(--bg); color: var(--text); font-family: 'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', sans-serif;
       -webkit-font-smoothing: antialiased; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px 16px; }
main { width: 100%; max-width: 420px; }
.logo { display: inline-flex; align-items: center; gap: 8px; color: var(--text); text-decoration: none; font-size: 16px; font-weight: 600; letter-spacing: -0.01em; margin-bottom: 40px; }
.logo .tile { fill: var(--text); } .logo .stroke { fill: var(--bg); } .logo .strike { fill: var(--redline); }
h1 { font-size: 28px; line-height: 34px; letter-spacing: -0.015em; font-weight: 600; }
p { margin-top: 12px; font-size: 16px; line-height: 26px; color: var(--muted); }
.btn { display: inline-flex; align-items: center; height: 40px; padding: 0 16px; margin-top: 28px; border-radius: 6px;
       background: var(--text); color: var(--bg); font-size: 14px; font-weight: 500; text-decoration: none; }
.btn:hover { opacity: 0.85; }
.btn:focus-visible { outline: 2px solid var(--muted); outline-offset: 2px; }
"""


def message_page(title: str, heading: str, message: str, cta_label: str, cta_url: str) -> str:
    """A full page with one heading, one line of text and one button.
    Every argument is escaped; pass plain text, not HTML."""
    e = html.escape
    site = get_settings().site_url
    return (
        "<!DOCTYPE html>\n"
        '<html lang="en"><head><meta charset="UTF-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="robots" content="noindex">'
        f"<title>{e(title)} | ToneSwap</title>"
        f'<link rel="icon" href="{e(site)}/favicon.svg" type="image/svg+xml">'
        f"<style>{_CSS}</style></head>"
        "<body><main>"
        f'<a class="logo" href="{e(site)}">{_MARK}ToneSwap</a>'
        f"<h1>{e(heading)}</h1>"
        f"<p>{e(message)}</p>"
        f'<a class="btn" href="{e(cta_url)}">{e(cta_label)}</a>'
        "</main></body></html>"
    )
