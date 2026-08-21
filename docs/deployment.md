# Ngekos.io - Deployment Guide

## Prerequisites

- Docker 24+ / Docker Compose 2+
- Portainer 2.19+ (for stack management)
- Cloudflare account with domain `ngekos.io`
- GitHub repository access (for CI/CD)
- Supabase self-hosted stack (included in docker-compose)

## Environment Variables

### Required (All Environments)

```bash
# .env (copy from .env.example)
# ─── Database ───
POSTGRES_PASSWORD=changeme_secure_password_32chars
JWT_SECRET=changeme_jwt_secret_64chars_minimum

# ─── Supabase ───
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... # Service role key from Supabase
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...    # Anon key from Supabase

# ─── Backend ───
REDIS_URL=redis://redis:6379
PORT=3000
GIN_MODE=release

# ─── Cloudflare Tunnel ───
CLOUDFLARE_TUNNEL_TOKEN=eyJhIjoi... # From Cloudflare Zero Trust dashboard
```

### Production Overrides (`.env.prod`)

```bash
# ─── Domain ───
FRONTEND_URL=https://ngekos.io
BACKEND_URL=https://api.ngekos.io

# ─── Security ───
CORS_ORIGIN=https://ngekos.io
RATE_LIMIT_REQUESTS=100
RATE_LIMIT_WINDOW=900

# ─── Monitoring ───
SENTRY_DSN=https://xxx@sentry.io/xxx
LOG_LEVEL=info
```

## Local Development

### 1. Start Supabase Stack
```bash
cd ngekos-io
docker compose -f docker-compose.supabase.yml up -d

# Wait for health checks
docker compose -f docker-compose.supabase.yml ps
```

### 2. Run Migrations
```bash
# Using Supabase CLI (install: brew install supabase/tap/supabase)
supabase db reset --linked

# Or manually via psql
docker exec -i ngekos-db psql -U postgres < backend/migrations/001_initial_schema.up.sql
docker exec -i ngekos-db psql -U postgres < backend/migrations/002_leaderboard_views.up.sql
docker exec -i ngekos-db psql -U postgres < backend/migrations/003_rls_policies.up.sql
docker exec -i ngekos-db psql -U postgres < backend/migrations/004_realtime_tables.up.sql
```

### 3. Start Application Services
```bash
# Development with hot reload
docker compose up -d --build

# View logs
docker compose logs -f backend
docker compose logs -f frontend
```

### 4. Access Services
| Service | URL |
|---------|-----|
| Frontend | http://localhost:8080 |
| Backend API | http://localhost:3000 |
| Supabase Studio | http://localhost:8000 |
| Kong Gateway | http://localhost:8000 |
| Database | localhost:5432 |
| Redis | localhost:6379 |

## Production Deployment (Portainer)

### 1. Prepare Portainer Stack

In Portainer → Stacks → Add Stack:
- **Name**: `ngekos-prod`
- **Build method**: Repository
- **Repository URL**: `https://github.com/nasruladtri/ngekos.git`
- **Compose path**: `docker-compose.prod.yml`
- **Environment variables**: Add all from `.env.prod`

### 2. Docker Compose Production (`docker-compose.prod.yml`)

```yaml
version: '3.8'

services:
  frontend:
    image: ghcr.io/nasruladtri/ngekos-frontend:${VERSION:-latest}
    restart: unless-stopped
    labels:
      - "traefik.enable=false"  # Using Cloudflare Tunnel
    deploy:
      replicas: 2
      resources:
        limits:
          memory: 128M
        reservations:
          memory: 64M

  backend:
    image: ghcr.io/nasruladtri/ngekos-backend:${VERSION:-latest}
    restart: unless-stopped
    environment:
      - SUPABASE_URL=http://supabase-kong:8000
      - SUPABASE_SERVICE_KEY=${SUPABASE_SERVICE_KEY}
      - JWT_SECRET=${JWT_SECRET}
      - REDIS_URL=redis://redis:6379
      - GIN_MODE=release
    deploy:
      replicas: 3
      resources:
        limits:
          memory: 256M
        reservations:
          memory: 128M
    depends_on:
      - redis
      - supabase-kong

  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis_data:/data
    deploy:
      replicas: 1
      placement:
        constraints: [node.role == manager]

  cloudflared:
    image: cloudflare/cloudflared:latest
    command: tunnel --no-autoupdate run --token ${CLOUDFLARE_TUNNEL_TOKEN}
    restart: unless-stopped
    deploy:
      replicas: 2
      placement:
        constraints: [node.role == manager]

volumes:
  redis_data:
    driver: local
```

### 3. Cloudflare Tunnel Setup

1. **Create Tunnel**:
   - Cloudflare Dashboard → Zero Trust → Networks → Tunnels
   - "Create a tunnel" → Name: `ngekos-prod`
   - Copy tunnel token → Add to `.env.prod` as `CLOUDFLARE_TUNNEL_TOKEN`

2. **Configure Public Hostnames**:
   | Subdomain | Service | Protocol | URL |
   |-----------|---------|----------|-----|
   | `ngekos.io` | Frontend | HTTP | `http://frontend:80` |
   | `api.ngekos.io` | Backend | HTTP | `http://backend:3000` |

3. **TLS Settings**:
   - SSL/TLS → Overview: **Full (Strict)**
   - SSL/TLS → Edge Certificates: **Always Use HTTPS** = On
   - SSL/TLS → Origin Server: **Create Certificate** (15 year, save as `origin-cert.pem`/`origin-key.pem`)

4. **WAF Rules** (Security → WAF):
   - Enable "Managed Ruleset" (OWASP)
   - Add custom rule: Block `POST /api/v1/me/gacha` > 10/min per IP

5. **Access Policies** (Optional - Zero Trust → Access):
   - Protect `/api/v1/admin/*` with email OTP or GitHub SSO

### 4. DNS Configuration (Cloudflare Dashboard)

| Type | Name | Content | Proxy |
|------|------|---------|-------|
| CNAME | @ | `<tunnel-id>.cfargotunnel.com` | ☁️ Proxied |
| CNAME | api | `<tunnel-id>.cfargotunnel.com` | ☁️ Proxied |
| CNAME | www | `<tunnel-id>.cfargotunnel.com` | ☁️ Proxied |

## CI/CD Pipeline (GitHub Actions)

### Workflow Files

#### `.github/workflows/ci.yml`
```yaml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

env:
  REGISTRY: ghcr.io
  IMAGE_NAME_FRONTEND: ${{ github.repository }}/frontend
  IMAGE_NAME_BACKEND: ${{ github.repository }}/backend

jobs:
  frontend-lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Lint CSS
        run: |
          cd frontend
          npx stylelint "css/**/*.css" --config .stylelintrc.json
      - name: Lint JS
        run: |
          cd frontend
          npx eslint "js/**/*.js" --config .eslintrc.json

  frontend-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - name: Install deps
        run: cd frontend && npm ci
      - name: Run tests
        run: cd frontend && npm test -- --coverage

  backend-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-go@v5
        with: { go-version: '1.22' }
      - name: Download deps
        run: cd backend && go mod download
      - name: Run tests
        run: cd backend && go test -race -coverprofile=coverage.out ./...
      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with: { files: backend/coverage.out }

  backend-build:
    needs: backend-test
    runs-on: ubuntu-latest
    if: github.event_name == 'push'
    steps:
      - uses: actions/checkout@v4
      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3
      - name: Login to GHCR
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - name: Build & Push Backend
        uses: docker/build-push-action@v5
        with:
          context: ./backend
          push: true
          tags: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME_BACKEND }}:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  frontend-build:
    needs: frontend-test
    runs-on: ubuntu-latest
    if: github.event_name == 'push'
    steps:
      - uses: actions/checkout@v4
      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3
      - name: Login to GHCR
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - name: Build & Push Frontend
        uses: docker/build-push-action@v5
        with:
          context: ./frontend
          push: true
          tags: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME_FRONTEND }}:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
```

#### `.github/workflows/cd.yml`
```yaml
name: CD

on:
  workflow_run:
    workflows: ["CI"]
    types: [completed]
    branches: [main]

jobs:
  deploy-staging:
    if: ${{ github.event.workflow_run.conclusion == 'success' }}
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - name: Deploy to Staging (Portainer Webhook)
        run: |
          curl -X POST "${{ secrets.PORTAINER_STAGING_WEBHOOK }}"

  deploy-production:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Manual Approval
        uses: trstringer/manual-approval@v1
        with:
          secret: ${{ github.token }}
          approvers: nasruladtri
      - name: Deploy to Production (Portainer Webhook)
        run: |
          curl -X POST "${{ secrets.PORTAINER_PROD_WEBHOOK }}"
```

### Required GitHub Secrets

| Secret | Description |
|--------|-------------|
| `PORTAINER_STAGING_WEBHOOK` | Portainer webhook URL for staging stack |
| `PORTAINER_PROD_WEBHOOK` | Portainer webhook URL for production stack |
| `CLOUDFLARE_TUNNEL_TOKEN` | Tunnel token (also in env) |
| `SUPABASE_SERVICE_KEY` | Service role key |
| `JWT_SECRET` | JWT signing secret |
| `POSTGRES_PASSWORD` | Database password |
| `SENTRY_DSN` | Error tracking DSN |

## Database Migrations

### Running Migrations in Production

```bash
# Option 1: Supabase CLI (recommended)
supabase db push --linked

# Option 2: Manual via Portainer exec
docker exec -i ngekos-db psql -U postgres < backend/migrations/005_new_feature.up.sql

# Option 3: CI/CD job
# Add to cd.yml after deploy:
# - name: Run Migrations
#   run: |
#     docker run --rm --network ngekos-prod_default \
#       -v $(pwd)/backend/migrations:/migrations \
#       postgres:16-alpine \
#       sh -c 'for f in /migrations/*.up.sql; do psql -h db -U postgres -d postgres -f "$f"; done'
```

### Rollback Procedure

```bash
# 1. Revert Docker images
docker service update --image ghcr.io/nasruladtri/ngekos-backend:<previous-sha> ngekos-prod_backend

# 2. Rollback migration (if down migration exists)
docker exec -i ngekos-db psql -U postgres < backend/migrations/005_new_feature.down.sql

# 3. Verify health
curl https://api.ngekos.io/health
```

## Monitoring & Alerting

### Health Checks

```bash
# Backend
curl -f https://api.ngekos.io/health || exit 1

# Frontend
curl -f https://ngekos.io/ || exit 1

# Database
docker exec ngekos-db pg_isready -U postgres || exit 1
```

### Key Metrics to Alert

| Metric | Warning | Critical |
|--------|---------|----------|
| Backend error rate | > 1% | > 5% |
| Backend latency (p99) | > 500ms | > 2s |
| Database CPU | > 70% | > 90% |
| Database connections | > 80% | > 95% |
| Redis memory | > 80% | > 95% |
| Cloudflare tunnel latency | > 200ms | > 1s |
| Realtime connections | - | Drop > 50% |

### Log Aggregation

```bash
# View logs via Portainer or:
docker compose logs -f --tail=100 backend

# Structured JSON logs (zerolog) - parse with jq:
docker compose logs backend | jq 'select(.level=="error")'
```

## Backup & Disaster Recovery

### Automated Backups

```bash
# Add to cron on DB host (or use Portainer scheduled job)
0 3 * * * docker exec ngekos-db pg_dump -U postgres postgres | gzip > /backups/ngekos_$(date +\%F).sql.gz
```

### Restore Procedure

```bash
# 1. Stop backend
docker compose stop backend

# 2. Restore database
gunzip -c /backups/ngekos_2024-01-15.sql.gz | docker exec -i ngekos-db psql -U postgres

# 3. Run any pending migrations
# 4. Restart backend
docker compose start backend
```

## Troubleshooting

| Issue | Diagnosis | Fix |
|-------|-----------|-----|
| Cloudflare 522 | Tunnel not connected | Check `cloudflared` logs, restart tunnel |
| Backend 500 | Check logs | `docker compose logs backend` |
| Auth failing | JWKS fetch failed | Verify Supabase Auth healthy, check JWT_SECRET |
| Realtime not working | WebSocket blocked | Check Cloudflare WebSocket support, Kong config |
| Slow queries | `pg_stat_statements` | Add indexes, optimize queries |

## Rollback Checklist

- [ ] Identify last known good commit
- [ ] Update docker-compose.prod.yml image tags
- [ ] Run `docker compose up -d --force-recreate`
- [ ] Verify health endpoints
- [ ] Check error rates in monitoring
- [ ] Notify team