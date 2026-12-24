PYTHON ?= /usr/bin/python3
API_PORT ?= 8088
FRONTEND_DIR := $(CURDIR)/frontend

.PHONY: help install backend frontend dev test build mockup

help:
	@echo "Practice 8 — Rubrica Studio (React + Material UI + Python rubrica + n8n)"
	@echo "  make install    # Install frontend npm dependencies"
	@echo "  make dev        # Run Python rubrica API (:$(API_PORT)) + Vite UI (:5173) together"
	@echo "  make backend    # Run only Python rubrica API (:$(API_PORT))"
	@echo "  make frontend   # Run only Vite frontend dev server (:5173)"
	@echo "  make test       # Run all Vitest + React Testing Library client tests"
	@echo "  make build      # TypeScript check + production Vite build"
	@echo "  make mockup     # Print path to interactive AI mockup HTML"

install:
	cd "$(FRONTEND_DIR)" && npm install

backend:
	RUBRICA_API_PORT=$(API_PORT) $(PYTHON) "$(CURDIR)/backend/server.py"

frontend:
	cd "$(FRONTEND_DIR)" && npm run dev

dev:
	@echo "Starting Rubrica Studio API on http://127.0.0.1:$(API_PORT) and UI on http://localhost:5173 ..."
	@bash -c 'trap "kill 0" EXIT; RUBRICA_API_PORT=$(API_PORT) $(PYTHON) "$(CURDIR)/backend/server.py" & cd "$(FRONTEND_DIR)" && npm run dev & wait'

test:
	cd "$(FRONTEND_DIR)" && npm test -- --reporter=verbose

build:
	cd "$(FRONTEND_DIR)" && npm run build

mockup:
	@echo "Open in browser: file://$(CURDIR)/mockup/rubrica-studio-mockup.html"
