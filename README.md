# ToneSwap

ToneSwap rewrites work messages in your own voice before you send them. Paste a draft, pick an action (Polish, Friendlier, Formal or Shorter) and say who it is for. An agent reads the draft, plans the change and streams the rewrite as it writes. It learns how you write from your own writing samples, then scores how close each rewrite is to your voice.

![The agent rewriting an email: tracked changes on the left, the read, plan, rewrite and check steps on the right](docs/screenshot.png)

It ran as a hosted product from 2026 until it shut down in December 2026. This repository is the full source, released under the MIT license.

## Features

- **Agent workspace**: streams each step (read, plan, rewrite), flags issues in the draft, and takes an optional instruction for the next run.
- **Voice profile**: built from writing you paste in and the drafts you rewrite (never the AI's output). Each rewrite gets a voice-match score.
- **Situations**: guided rewrites for hard emails (say no, follow up, apologize, ask politely, reply).
- **Email tone checker**: reads a draft and flags how it will come across.
- **Accounts and plans**: email and password or Google sign-in, guest/free/trial/Pro daily limits, Stripe subscriptions, transactional emails through Resend.
- **SEO pages**: tool and guide pages are prerendered to static HTML at build time.

## Stack

| Part | Tech |
|------|------|
| Backend | FastAPI, SQLAlchemy 2, SQLite, PyJWT |
| AI | Claude through the Anthropic SDK (model names are settings) |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS |
| Optional services | Stripe, Resend, Google OAuth, PostHog, Google Analytics |

## Running it locally

You need Python 3.10 or newer, Node 20 or newer, and an [Anthropic API key](https://console.anthropic.com/).

```bash
make setup             # backend venv, NLTK data, backend/.env from the example
make setup-frontend    # npm install
```

Put your `ANTHROPIC_API_KEY` in `backend/.env`, then run the two servers in separate terminals:

```bash
make run       # API on http://localhost:8000
make run-dev   # app on http://localhost:5173 (proxies /api to the API)
```

Without an API key the app still starts, but rewrites fail. Without `JWT_SECRET` it uses a random secret, so sessions end when the server restarts.

## Configuration

Backend settings live in `backend/.env`; every key is listed with a comment in [`backend/.env.example`](backend/.env.example). Only `ANTHROPIC_API_KEY` is needed to run it locally; production also needs a `JWT_SECRET` of at least 32 characters. Stripe, Resend, Google sign-in and PostHog switch on when their keys are set.

Frontend settings are build-time variables in [`frontend/.env`](frontend/.env). Override them in `frontend/.env.local`:

| Variable | Purpose |
|----------|---------|
| `VITE_SITE_URL` | Public URL of the site, used in canonical links, the sitemap, `robots.txt`, `llms.txt`, share tags and structured data |
| `VITE_GOOGLE_CLIENT_ID` | Google sign-in button |
| `VITE_GA_ID` | Google Analytics, off when empty |
| `VITE_POSTHOG_KEY` / `VITE_POSTHOG_HOST` | PostHog, off when empty |

Daily limits, word limits and model names are in `backend/app/config.py` and can be overridden by environment variables of the same name.

## Production build

```bash
make build                                         # tsc, vite build, prerender
cd backend && .venv/bin/uvicorn app.main:app --port 8000 \
  --proxy-headers --forwarded-allow-ips=127.0.0.1
```

FastAPI serves the built frontend from `frontend/dist`, so one process serves the app and the API. Put it behind a reverse proxy with TLS and set `--forwarded-allow-ips` to the proxy's address, so rate limits see each visitor's IP. Set `PRODUCTION=true`, `JWT_SECRET` and `FRONTEND_URL` (your public URL), and build the frontend with `VITE_SITE_URL` set to the same URL.

The tables are created on first start. Two optional email jobs can run from cron (they need `RESEND_API_KEY`):

```bash
backend/.venv/bin/python scripts/send_nurture.py   # onboarding and trial emails, daily
backend/.venv/bin/python scripts/send_digest.py    # weekly activity digest
```

## Project layout

```
backend/app/
  main.py          app setup, security headers, serves the built frontend
  config.py        settings, read from backend/.env
  routes/          auth, paraphrase (agent), voice, history, credits, webhook, ...
  services/        ai.py (prompts and model calls), voice profile, rate limits, email
backend/tests/     pytest suite
frontend/src/
  pages/           routes; tool and guide pages share components/ToolPageLayout
  components/      workspace (the agent UI), app shell, UI kit
  lib/api.ts       typed API client
frontend/tests/    rendering and browser tests
frontend/DESIGN.md design system: tokens, type scale, components
scripts/
  check.sh         runs every test
```

## Tests

```bash
make test
```

This runs pyflakes and ESLint, the type-checked production build, the backend tests (`backend/tests`, pytest), and the frontend tests (`frontend/tests`, Node's test runner, with headless Chrome through Puppeteer for the built site). Run one side on its own with `cd backend && .venv/bin/pytest` or `cd frontend && npm test`. No test calls the Anthropic API or any other external service.

## License

[MIT](LICENSE)
