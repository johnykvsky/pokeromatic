.PHONY: help install build clean test typecheck dev start stop restart status logs tunnel stop-tunnel

PID_FILE := .pokeromatic.pid
LOG_FILE := .pokeromatic.log
TUNNEL_PID_FILE := .cloudflared.pid
TUNNEL_LOG_FILE := .cloudflared.log
PORT ?= 3000

help:
	@echo "Pokeromatic Makefile targets:"
	@echo "  make install      - Install npm dependencies"
	@echo "  make build        - Build shared, client, and server"
	@echo "  make clean        - Stop server and remove build outputs, caches, and logs"
	@echo "  make test         - Run server unit tests"
	@echo "  make typecheck    - Typecheck all workspaces"
	@echo "  make dev          - Run dev servers (foreground)"
	@echo "  make start        - Build (if needed) and start server in background"
	@echo "  make stop         - Stop background server (and tunnel if running)"
	@echo "  make restart      - Restart background server"
	@echo "  make status       - Show server and tunnel status"
	@echo "  make logs         - Tail server logs"
	@echo "  make tunnel       - Start cloudflared quick tunnel in background and print URL"
	@echo "  make stop-tunnel  - Stop cloudflared tunnel"

install:
	npm install

build:
	npm run build

clean: stop
	rm -rf dist shared/dist server/dist client/dist coverage server/coverage .vite client/.vite \
		*.tsbuildinfo shared/*.tsbuildinfo server/*.tsbuildinfo client/*.tsbuildinfo \
		$(LOG_FILE) $(TUNNEL_LOG_FILE)
	@echo "Cleaned build outputs, caches, and logs."

test:
	npm test

typecheck:
	npm run typecheck

dev:
	npm run dev

start:
	@if [ -f $(PID_FILE) ] && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
		echo "Pokeromatic is already running (PID $$(cat $(PID_FILE))) on http://localhost:$(PORT)"; \
	else \
		if [ ! -f server/dist/index.js ] || [ ! -f client/dist/index.html ]; then \
			echo "Building Pokeromatic..."; \
			npm run build; \
		fi; \
		PORT=$(PORT) nohup node server/dist/index.js > $(LOG_FILE) 2>&1 & \
		echo $$! > $(PID_FILE); \
		sleep 1; \
		if kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
			echo "Pokeromatic started (PID $$(cat $(PID_FILE))) on http://localhost:$(PORT)"; \
		else \
			echo "Failed to start Pokeromatic. Check $(LOG_FILE):"; \
			cat $(LOG_FILE); \
			rm -f $(PID_FILE); \
			exit 1; \
		fi; \
	fi

stop: stop-tunnel
	@if [ -f $(PID_FILE) ]; then \
		PID=$$(cat $(PID_FILE)); \
		if kill -0 $$PID 2>/dev/null; then \
			kill $$PID; \
			echo "Stopped Pokeromatic (PID $$PID)"; \
		else \
			echo "Pokeromatic was not running (stale PID file $(PID_FILE) removed)"; \
		fi; \
		rm -f $(PID_FILE); \
	fi

restart: stop build start

status:
	@if [ -f $(PID_FILE) ] && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
		echo "Pokeromatic server: RUNNING (PID $$(cat $(PID_FILE)), port $(PORT))"; \
	else \
		echo "Pokeromatic server: STOPPED"; \
	fi
	@if [ -f $(TUNNEL_PID_FILE) ] && kill -0 $$(cat $(TUNNEL_PID_FILE)) 2>/dev/null; then \
		URL=$$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' $(TUNNEL_LOG_FILE) 2>/dev/null | head -n 1); \
		echo "Cloudflare tunnel: RUNNING (PID $$(cat $(TUNNEL_PID_FILE))) $${URL:+-> $$URL}"; \
	else \
		echo "Cloudflare tunnel: STOPPED"; \
	fi

logs:
	@tail -f $(LOG_FILE)

tunnel:
	@command -v cloudflared >/dev/null 2>&1 || { echo "Error: cloudflared is not installed."; exit 1; }
	@if [ -f $(TUNNEL_PID_FILE) ] && kill -0 $$(cat $(TUNNEL_PID_FILE)) 2>/dev/null; then \
		URL=$$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' $(TUNNEL_LOG_FILE) 2>/dev/null | head -n 1); \
		echo "Tunnel already running (PID $$(cat $(TUNNEL_PID_FILE))) $${URL:+-> $$URL}"; \
	else \
		nohup cloudflared tunnel --url http://localhost:$(PORT) > $(TUNNEL_LOG_FILE) 2>&1 & \
		echo $$! > $(TUNNEL_PID_FILE); \
		echo "Starting cloudflared tunnel..."; \
		for i in 1 2 3 4 5 6 7 8 9 10; do \
			URL=$$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' $(TUNNEL_LOG_FILE) 2>/dev/null | head -n 1); \
			if [ -n "$$URL" ]; then \
				echo "Share this URL with friends: $$URL"; \
				break; \
			fi; \
			sleep 1; \
		done; \
	fi

stop-tunnel:
	@if [ -f $(TUNNEL_PID_FILE) ]; then \
		PID=$$(cat $(TUNNEL_PID_FILE)); \
		if kill -0 $$PID 2>/dev/null; then \
			kill $$PID; \
			echo "Stopped cloudflared tunnel (PID $$PID)"; \
		fi; \
		rm -f $(TUNNEL_PID_FILE); \
	fi
