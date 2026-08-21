# Ngekos.io Makefile

.PHONY: help dev build test lint clean deploy

# Default target
help:
	@echo "Ngekos.io - Available commands:"
	@echo ""
	@echo "Development:"
	@echo "  make dev          - Start all services (Supabase + App)"
	@echo "  make dev-frontend - Start frontend only"
	@echo "  make dev-backend  - Start backend only"
	@echo "  make dev-supabase - Start Supabase stack only"
	@echo ""
	@echo "Building:"
	@echo "  make build        - Build all Docker images"
	@echo "  make build-frontend"
	@echo "  make build-backend"
	@echo ""
	@echo "Testing:"
	@echo "  make test         - Run all tests"
	@echo "  make test-frontend"
	@echo "  make test-backend"
	@echo "  make test-e2e     - Run Playwright E2E tests"
	@echo ""
	@echo "Linting:"
	@echo "  make lint         - Run all linters"
	@echo "  make lint-frontend"
	@echo "  make lint-backend"
	@echo ""
	@echo "Database:"
	@echo "  make migrate      - Run migrations"
	@echo "  make migrate-down - Rollback last migration"
	@echo "  make db-reset     - Reset database (DEV ONLY)"
	@echo ""
	@echo "Cleanup:"
	@echo "  make clean        - Stop and remove containers/volumes"
	@echo "  make clean-all    - Nuclear clean (including images)"
	@echo ""
	@echo "Deploy:"
	@echo "  make deploy-staging"
	@echo "  make deploy-prod"

# ─── Development ───

dev:
	docker compose -f docker-compose.supabase.yml up -d
	@echo "Waiting for Supabase to be healthy..."
	@sleep 10
	docker compose up --build

dev-supabase:
	docker compose -f docker-compose.supabase.yml up -d

dev-frontend:
	docker compose up frontend --build

dev-backend:
	docker compose up backend --build

# ─── Building ───

build: build-frontend build-backend

build-frontend:
	docker build -t ghcr.io/nasruladtri/ngekos-frontend:dev ./frontend

build-backend:
	docker build -t ghcr.io/nasruladtri/ngekos-backend:dev ./backend

# ─── Testing ───

test: test-frontend test-backend

test-frontend:
	cd frontend && npm test -- --coverage --watchAll=false

test-backend:
	cd backend && go test -race -coverprofile=coverage.out ./...

test-e2e:
	cd frontend && npx playwright test

# ─── Linting ───

lint: lint-frontend lint-backend

lint-frontend:
	cd frontend && npx stylelint "css/**/*.css" && npx eslint "js/**/*.js"

lint-backend:
	cd backend && golangci-lint run

# ─── Database ───

migrate:
	docker exec -i ngekos-db psql -U postgres < backend/migrations/001_initial_schema.up.sql
	docker exec -i ngekos-db psql -U postgres < backend/migrations/002_leaderboard_views.up.sql
	docker exec -i ngekos-db psql -U postgres < backend/migrations/003_rls_policies.up.sql
	docker exec -i ngekos-db psql -U postgres < backend/migrations/004_realtime_tables.up.sql
	docker exec -i ngekos-db psql -U postgres < backend/migrations/005_item_definitions.up.sql

migrate-down:
	@echo "Manual rollback required - check migrations/*.down.sql"

db-reset:
	docker compose -f docker-compose.supabase.yml down -v
	docker compose -f docker-compose.supabase.yml up -d
	@sleep 15
	$(MAKE) migrate

# ─── Cleanup ───

clean:
	docker compose down -v
	docker compose -f docker-compose.supabase.yml down -v

clean-all:
	docker compose down -v --rmi all
	docker compose -f docker-compose.supabase.yml down -v --rmi all
	docker system prune -af

# ─── Deploy ───

deploy-staging:
	curl -X POST "$(PORTAINER_STAGING_WEBHOOK)"

deploy-prod:
	curl -X POST "$(PORTAINER_PROD_WEBHOOK)"

# ─── Utilities ───

logs:
	docker compose logs -f

logs-backend:
	docker compose logs -f backend

logs-frontend:
	docker compose logs -f frontend

logs-supabase:
	docker compose -f docker-compose.supabase.yml logs -f

ps:
	docker compose ps

shell-backend:
	docker exec -it ngekos-backend sh

shell-db:
	docker exec -it ngekos-db psql -U postgres

shell-redis:
	docker exec -it ngekos-redis redis-cli