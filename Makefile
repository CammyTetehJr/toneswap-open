.PHONY: setup setup-frontend run run-dev build test

setup:
	cd backend && python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt -r requirements-dev.txt
	backend/.venv/bin/python -m nltk.downloader -q punkt_tab averaged_perceptron_tagger_eng
	cp -n backend/.env.example backend/.env || true

setup-frontend:
	cd frontend && npm install

run:
	cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000

run-dev:
	cd frontend && npm run dev

build:
	cd frontend && npm run build

test:
	scripts/check.sh
