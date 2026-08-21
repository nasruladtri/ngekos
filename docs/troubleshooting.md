# Troubleshooting Guide

## Quick Diagnostics

```bash
# Check all services healthy
docker compose ps

# View logs
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f supabase-kong

# Health endpoints
curl http://localhost:3000/health
curl http://localhost:8080/
curl http://localhost:8000/health
```

---

## Common Issues

### 1. Frontend Won't Load / Blank Page

**Symptoms**: White screen, console errors

**Check**:
```bash
# 1. Nginx running?
docker compose logs frontend | grep -E "error|fail"

# 2. Static files copied?
docker exec ngekos-frontend ls -la /usr/share/nginx/html/

# 3. Import map syntax?
# Check browser console for: "Failed to resolve module specifier"
```

**Fixes**:
- Verify `nginx.conf` has correct `try_files` for SPA
- Ensure `index.html` has correct import map paths
- Check CORS headers for ES modules

---

### 2. Backend 500 / 502 Errors

**Symptoms**: API returns 500, 502, or timeout

**Check**:
```bash
# Backend logs
docker compose logs backend --tail=100

# Supabase connectivity
docker exec ngekos-backend curl -s http://supabase-kong:8000/health

# Database
docker exec ngekos-db pg_isready -U postgres
```

**Common Causes**:
| Error | Cause | Fix |
|-------|-------|-----|
| `connection refused` | Supabase not ready | Wait for health checks, check `depends_on` |
| `JWT validation failed` | JWKS fetch failed | Verify `SUPABASE_URL`, `JWT_SECRET` match |
| `rate limit exceeded` | Redis down | Check Redis container, `REDIS_URL` |

---

### 3. Auth Not Working

**Symptoms**: Login fails, token invalid, 401 on API calls

**Debug**:
```bash
# 1. Check Supabase Auth logs
docker compose logs supabase-auth | tail -50

# 2. Verify JWKS endpoint
curl http://localhost:8000/auth/v1/jwks

# 3. Check frontend token storage
# Browser DevTools → Application → LocalStorage → supabase.auth.token
```

**Fixes**:
- Ensure `JWT_SECRET` matches between Supabase Auth and Backend
- Verify `SUPABASE_URL` in frontend points to Kong (port 8000)
- Check email confirmation settings in Supabase Auth

---

### 4. Realtime Not Connecting

**Symptoms**: No live leaderboard updates, room visits fail

**Check**:
```bash
# Realtime logs
docker compose logs supabase-realtime | tail -50

# WebSocket connection (browser DevTools → Network → WS)
# Should connect to: ws://localhost:8000/realtime/v1/websocket

# Kong config for WS
cat supabase/kong.yml | grep -A 10 "realtime"
```

**Fixes**:
- Kong must proxy WebSocket: `websocket: true` in route config
- Cloudflare Tunnel: WebSocket enabled by default
- Check `supabase-realtime` env: `SECRET_KEY_BASE` = `JWT_SECRET`

---

### 5. Database Migration Failures

**Symptoms**: `docker compose up` fails on `db` or migration errors

**Fixes**:
```bash
# Reset database (DEV ONLY - destroys data)
docker compose down -v
docker compose up -d db
# Wait for healthy, then run migrations

# Manual migration
docker exec -i ngekos-db psql -U postgres < backend/migrations/001_initial_schema.up.sql

# Check migration status
docker exec ngekos-db psql -U postgres -c "\dt"
```

---

### 6. Cloudflare Tunnel Issues

**Symptoms**: 522 Connection Timed Out, 503 Service Unavailable

**Check**:
```bash
# Tunnel status
docker compose logs cloudflared

# Token valid?
# Cloudflare Dashboard → Zero Trust → Tunnels → ngekos-prod

# DNS propagation
dig ngekos.io +short
```

**Fixes**:
- Tunnel token expired → regenerate in Cloudflare dashboard
- Service not running → check `cloudflared` container health
- Wrong hostname in tunnel config → verify public hostnames

---

### 7. Save/Sync Issues

**Symptoms**: Progress lost, "Failed to save" toasts

**Debug**:
```bash
# Check backend save endpoint
curl -X PATCH https://api.ngekos.io/api/v1/me \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"money": 100000}'

# Check Supabase logs
docker compose logs supabase-rest | grep -i "upsert\|players"
```

**Fixes**:
- RLS policy blocking → verify `auth.uid()` matches `user_id`
- Service key missing → check `SUPABASE_SERVICE_KEY` in backend env
- Network timeout → increase backend HTTP client timeout

---

### 8. Performance Issues

**Symptoms**: High latency, laggy gameplay, high CPU

**Check**:
```bash
# Backend metrics
curl http://localhost:3000/metrics | grep -E "http_request_duration|db_query"

# Database
docker exec ngekos-db psql -U postgres -c "SELECT * FROM pg_stat_activity;"

# Redis
docker exec ngekos-redis redis-cli INFO stats
```

**Optimizations**:
| Issue | Fix |
|-------|-----|
| Slow leaderboard | Materialized view + `REFRESH CONCURRENTLY` |
| High DB CPU | Add indexes, check `pg_stat_statements` |
| Memory leak | Check Go `pprof`, Node heap snapshots |
| Canvas lag | Reduce draw calls, use sprite sheets |

---

## Environment-Specific

### Local Development

```bash
# Port conflicts
lsof -i :3000 :8080 :8000 :5432 :6379

# Reset everything
docker compose down -v && docker compose up --build
```

### Production (Portainer)

```bash
# Stack not updating
# Portainer → Stacks → ngekos-prod → "Update the stack" → "Re-pull image"

# Check image tags
docker image ls ghcr.io/nasruladtri/ngekos-*

# Force recreate
docker compose -f docker-compose.prod.yml up -d --force-recreate
```

---

## Log Analysis

```bash
# Structured logs (JSON) - filter with jq
docker compose logs backend | jq 'select(.level=="error")'

# Search for specific user
docker compose logs backend | jq 'select(.user_id=="uuid-here")'

# Trace request
docker compose logs backend | jq 'select(.request_id=="req-abc123")'

# Supabase PostgREST logs
docker compose logs supabase-rest | jq 'select(.status>=400)'
```

---

## Emergency Procedures

### Database Corruption
```bash
# 1. Stop writes
docker compose stop backend

# 2. Restore from backup
gunzip -c /backups/ngekos_2024-01-15.sql.gz | docker exec -i ngekos-db psql -U postgres

# 3. Verify
docker exec ngekos-db psql -U postgres -c "SELECT count(*) FROM players;"

# 4. Restart
docker compose start backend
```

### Complete Outage
```bash
# 1. Check Cloudflare status
# 2. Check VPS/host status
# 3. Restart all
docker compose down && docker compose up -d

# 4. Verify health
curl -f https://ngekos.io/ && curl -f https://api.ngekos.io/health
```

---

## Useful Commands Reference

```bash
# Supabase CLI (if installed)
supabase status
supabase db reset
supabase migration list

# Redis
docker exec ngekos-redis redis-cli KEYS "*"
docker exec ngekos-redis redis-cli FLUSHALL

# Database
docker exec ngekos-db psql -U postgres -c "SELECT * FROM players LIMIT 5;"
docker exec ngekos-db psql -U postgres -c "SELECT refresh_leaderboards();"

# Nginx config test
docker exec ngekos-frontend nginx -t

# Go binary debug
docker exec ngekos-backend ./server -version
```