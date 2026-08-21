# Ngekos.io - System Architecture

## Overview

Ngekos.io is a web-based idle simulation game where players manage a kosan (boarding house) room, earn money through passive income and active work, maintain sanity and electricity, and collect furniture via gacha mechanics. The game features real-time leaderboards and multiplayer room visits.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLOUDFLARE TUNNEL                               │
│  ┌──────────────────┐    ┌──────────────────┐    ┌────────────────────┐    │
│  │   ngekos.io      │    │  api.ngekos.io   │    │  ws.ngekos.io      │    │
│  │   (Frontend)     │    │   (Backend)      │    │  (Realtime)        │    │
│  └────────┬─────────┘    └────────┬─────────┘    └────────┬───────────┘    │
└───────────┼───────────────────────┼────────────────────────┼────────────────┘
            │                       │                        │
            ▼                       ▼                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            DOCKER NETWORK (Portainer)                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │
│  │  Frontend   │  │  Backend    │  │  Supabase   │  │  Redis          │   │
│  │  (Nginx)    │  │  (Go)       │  │  (Self-host)│  │  (Cache/Rate)   │   │
│  │  Port: 80   │  │  Port: 3000 │  │  Port: 8000 │  │  Port: 6379     │   │
│  └─────────────┘  └──────┬──────┘  └─────────────┘  └─────────────────┘   │
└─────────────────────────┼──────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          POSTGRESQL (Supabase DB)                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │
│  │  Players    │  │  Rooms      │  │  Inventory  │  │  Gacha History  │   │
│  │  (auth)     │  │  (grid)     │  │  (items)    │  │  (audit)      │   │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Service Responsibilities

### Frontend (Nginx + Vanilla JS)
- **Static Asset Serving**: HTML, CSS, JS, images, audio
- **Game Engine**: Main loop, rendering (Canvas 2D), input handling
- **State Management**: Local-first GameState with Supabase sync
- **UI Layer**: DOM-based menus, modals, HUD
- **Realtime Client**: Supabase Realtime subscriptions
- **Auth Flow**: Supabase Auth (email/password) + session management
- **PWA**: Service Worker for offline support

### Backend (Go + Gin)
- **API Gateway**: REST endpoints for game actions
- **Auth Validation**: JWT verification via Supabase JWKS
- **Business Logic**: Economy calculations, gacha RNG, grid validation
- **Data Access**: Repository pattern over Supabase REST
- **Realtime Broadcast**: Server-side events to Supabase Realtime
- **Rate Limiting**: Redis-backed sliding window
- **Admin Operations**: User management, leaderboard refresh

### Supabase (Self-hosted Stack)
- **PostgreSQL**: Primary data store with RLS
- **GoTrue (Auth)**: Email/password, JWT issuance, JWKS endpoint
- **PostgREST**: Auto-generated REST API from schema
- **Realtime**: WebSocket server for live updates
- **Kong**: API Gateway routing to internal services

### Redis
- **Rate Limiting**: Sliding window counters per IP/user
- **Session Cache**: Temporary storage for auth tokens
- **Leaderboard Cache**: Materialized view refresh coordination

## Data Flow

### Game Tick (1 second fixed timestep)
```
MainLoop (rAF)
    │
    ├─► accumulator += delta
    │
    ├─► while accumulator >= 1000ms:
    │       │
    │       ├─► EventBus.emit('tick', { dt: 1000 })
    │       │       │
    │       │       ├─► EconomySystem: calculate income/drains
    │       │       ├─► GameState: mutate state.player
    │       │       ├─► GameState: markDirty('player')
    │       │       └─► EventBus.emit('economy:change', state.player)
    │       │
    │       └─► accumulator -= 1000
    │
    └─► EventBus.emit('render', { alpha: accumulator / 1000 })
            │
            ├─► CanvasEngine.draw(state, dragState)
            └─► UIManager.update(dirtyFlags)
```

### Save Flow (Dual Persistence)
```
GameState.save()
    │
    ├─► LocalStorage (immediate, debounced 500ms)
    │       └─► Key: 'ngekos_state' → JSON.stringify(state)
    │
    └─► Supabase Sync (periodic, every 60s)
            │
            ├─► Backend API: PATCH /api/v1/me + PUT /api/v1/room
            │       │
            │       ├─► Validate JWT
            │       ├─► Business logic verification
            │       └─► Upsert to PostgreSQL via Supabase client
            │
            └─► On conflict: Server wins (updated_at comparison)
```

### Gacha Flow
```
User clicks "Gacha"
    │
    ├─► Frontend: GachaSystem.roll()
    │       ├─► Check money >= 25000
    │       ├─► Deduct money locally
    │       ├─► WeightedRandom from item_db
    │       ├─► setTimeout(3000) → "Courier arriving..."
    │       └─► After delay: add to inventory, emit 'gacha:result'
    │
    └─► Backend: POST /api/v1/me/gacha
            ├─► Validate JWT, check money server-side
            ├─► Atomic transaction: deduct money, add inventory, log history
            ├─► Broadcast to Realtime: 'leaderboard:money' update
            └─► Return { itemId, rarity, newMoney }
```

### Room Visit (Multiplayer)
```
Visitor clicks "Visit" on leaderboard
    │
    ├─► Frontend: RealtimeSystem.joinRoom(ownerId)
    │       ├─► Supabase Realtime: channel `room:visit:${ownerId}`
    │       ├─► track({ user_id, online: true })
    │       └─► Fetch room state via GET /api/v1/room?owner=${ownerId}
    │
    ├─► Backend: POST /api/v1/room/visit
    │       ├─► Create room_visits record
    │       └─► Broadcast presence via Realtime
    │
    └─► Both clients: Receive presence sync, render visitor avatar
            │
            ├─► Visitor actions → broadcast 'visit_action'
            └─► Owner sees real-time interactions
```

## Communication Protocols

| Channel | Protocol | Direction | Use Case |
|---------|----------|-----------|----------|
| Frontend ↔ Backend | HTTPS/REST + JSON | Request/Response | Game actions, state sync |
| Frontend ↔ Supabase | HTTPS/REST + JSON | Request/Response | Auth, direct DB reads |
| Frontend ↔ Supabase Realtime | WebSocket (WSS) | Pub/Sub | Leaderboard, presence, notifications |
| Backend ↔ Supabase | HTTPS/REST (service key) | Request/Response | Admin writes, broadcasts |
| Backend ↔ Redis | RESP3 | Request/Response | Rate limit, cache |
| Cloudflare ↔ Services | HTTP/2 | Proxy | TLS termination, DDoS protection |

## Security Boundaries

```
┌─────────────────────────────────────────────────────────────┐
│                    PUBLIC INTERNET                            │
└─────────────────────────────┬───────────────────────────────┘
                              │ HTTPS (Cloudflare TLS)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    CLOUDFLARE EDGE                            │
│  - WAF Rules (OWASP Top 10)                                 │
│  - Bot Management                                           │
│  - Rate Limiting (per IP)                                   │
│  - DDoS Protection                                          │
└─────────────────────────────┬───────────────────────────────┘
                              │ Cloudflare Tunnel (outbound only)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    DOCKER NETWORK (Private)                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    │
│  │Frontend  │  │ Backend  │  │Supabase  │  │  Redis   │    │
│  │  :80     │  │  :3000   │  │  :8000   │  │  :6379   │    │
│  └──────────┘  └────┬─────┘  └──────────┘  └──────────┘    │
└─────────────────────┼────────────────────────────────────────┘
                      │ Service Key (Backend only)
                      ▼
┌─────────────────────────────────────────────────────────────┐
│                 POSTGRESQL (Supabase DB)                     │
│  - RLS Policies enforce row-level access                    │
│  - Only authenticated users access own data                 │
│  - Service key bypasses RLS for admin operations            │
└─────────────────────────────────────────────────────────────┘
```

## Scalability Considerations

| Component | Scaling Strategy | Limits |
|-----------|------------------|--------|
| Frontend | CDN (Cloudflare) + Nginx static | Unlimited static |
| Backend | Horizontal (stateless) + Redis session | ~10k concurrent per instance |
| Supabase DB | Read replicas + connection pooling | Vertical + read scaling |
| Realtime | Supabase Realtime horizontal | ~100k connections per node |
| Redis | Cluster mode | Horizontal sharding |

## Failure Modes & Mitigations

| Failure | Detection | Mitigation |
|---------|-----------|------------|
| Backend down | Health check `/health` | Frontend continues offline, queues saves |
| Supabase Auth down | JWKS fetch fails | Cached JWKS (24h TTL), allow offline play |
| Realtime disconnect | Channel `error` event | Auto-reconnect with exponential backoff |
| Database overload | Query latency > 500ms | Read replicas, query optimization |
| Cloudflare tunnel down | Tunnel health check | Fallback DNS to direct IP (emergency) |

## Technology Versions (Pinned)

| Component | Version | Update Policy |
|-----------|---------|---------------|
| Go | 1.22.x | Minor updates monthly |
| Gin | 1.9.x | Patch updates weekly |
| PostgreSQL | 16.x | Major version annually |
| Supabase Stack | Latest stable | Monthly |
| Nginx | 1.25.x (alpine) | Security patches |
| Node (build tools) | 20.x LTS | Not in runtime |

## Deployment Topology

```
Production (Portainer Stack)
├── frontend (3 replicas)
├── backend (3 replicas)
├── supabase-db (1 primary + 1 replica)
├── supabase-auth (2 replicas)
├── supabase-rest (2 replicas)
├── supabase-realtime (2 replicas)
├── supabase-kong (2 replicas)
├── redis (1 primary + 2 replicas)
└── cloudflared (2 replicas, different zones)
```

## Monitoring & Observability

- **Metrics**: Prometheus + Grafana (custom dashboards)
- **Logs**: Loki + structured JSON logging (zerolog)
- **Traces**: Tempo + OpenTelemetry (Go + JS)
- **Alerts**: 
  - Backend error rate > 1%
  - Realtime connection drops > 10/min
  - Database CPU > 80%
  - Tunnel latency > 500ms