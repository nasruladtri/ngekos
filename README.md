# Ngekos.io

Simulasi Hidup Kosan - Web-based idle simulation game built with vanilla JavaScript (frontend) and Go (backend), deployed via Docker + Portainer with Cloudflare Tunnel.

## 🎮 Game Features

- **Room Management**: Drag & drop furniture on a grid-based room
- **Economy System**: Money, Sanity, GPA, Electricity resources
- **Passive Income**: Items generate money over time (requires electricity)
- **Gacha System**: Weighted RNG with pity system for rare items
- **Multiplayer**: Visit other players' rooms in real-time
- **Leaderboards**: Real-time money & GPA rankings
- **Cloud Save**: Automatic sync to Supabase (self-hosted)

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    CLOUDFLARE TUNNEL                         │
│  ┌──────────────┐    ┌──────────────┐    ┌───────────────┐  │
│  │  ngekos.io   │    │ api.ngekos.io │    │ ws.ngekos.io  │  │
│  │  (Frontend)  │    │  (Backend)    │    │ (Realtime)    │  │
│  └──────┬───────┘    └──────┬────────┘    └──────┬────────┘  │
└─────────┼───────────────────┼──────────────────────┼───────────┘
          │                   │                      │
          ▼                   ▼                      ▼
┌─────────────────────────────────────────────────────────────┐
│                      DOCKER NETWORK                          │
│  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐ │
│  │ Frontend  │  │  Backend  │  │ Supabase  │  │  Redis    │ │
│  │  (Nginx)  │  │   (Go)    │  │ (Self-host)│  │ (Cache)   │ │
│  │  Port 80  │  │ Port 3000 │  │ Port 8000 │  │ Port 6379 │ │
│  └───────────┘  └───────────┘  └───────────┘  └───────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Vanilla JS (ES Modules), HTML5 Canvas, CSS3 |
| **Backend** | Go 1.22, Gin, Zerolog |
| **Database** | PostgreSQL 16 (Supabase self-hosted) |
| **Auth** | Supabase GoTrue (Email/Password) |
| **Realtime** | Supabase Realtime (WebSocket) |
| **Cache/Rate Limit** | Redis 7 |
| **API Gateway** | Kong (Supabase) |
| **Tunnel/SSL** | Cloudflare Tunnel |
| **Deploy** | Docker Compose, Portainer, GitHub Actions |
| **CI/CD** | GitHub Actions → GHCR → Portainer Webhook |

## 📁 Project Structure

```
ngekos-io/
├── .github/workflows/     # CI/CD pipelines
├── docs/                  # Documentation (architecture, API, deployment)
├── supabase/              # Supabase config (Kong, init SQL)
├── frontend/              # Static assets + Vanilla JS game
│   ├── public/            # index.html, manifest, sw.js
│   ├── css/               # Design system, components, screens
│   ├── js/                # Game engine (ES Modules)
│   │   ├── core/          # State, loop, events, auth
│   │   ├── systems/       # Economy, Gacha, Grid, Realtime
│   │   └── render/        # CanvasEngine, UIManager
│   └── assets/            # Sprites, audio, fonts
├── backend/               # Go API server
│   ├── cmd/server/        # Entry point
│   ├── internal/          # Private packages
│   │   ├── config/        # Viper configuration
│   │   ├── auth/          # JWT validation, middleware
│   │   ├── handlers/      # HTTP handlers
│   │   ├── services/      # Business logic
│   │   ├── models/        # Domain types
│   │   ├── repository/    # Data access
│   │   └── platform/      # Supabase, Redis, Sentry clients
│   └── migrations/        # SQL migrations
└── docker-compose*.yml    # Docker orchestration
```

## 🚀 Quick Start

### Prerequisites
- Docker 24+ / Docker Compose 2+
- Go 1.22+ (for local backend dev)
- Node 20+ (for frontend tooling)

### Local Development

```bash
# 1. Clone and enter
git clone https://github.com/nasruladtri/ngekos.git
cd ngekos-io

# 2. Copy env template
cp .env.example .env
# Edit .env with your values

# 3. Start Supabase stack
docker compose -f docker-compose.supabase.yml up -d

# 3. Run migrations (wait for db healthy)
make migrate

# 4. Start application
docker compose up --build

# 5. Access
# Frontend: http://localhost:8080
# Backend API: http://localhost:3000/health
# Supabase Studio: http://localhost:8081
```

### Development with Hot Reload

```bash
# Backend (air)
cd backend && air -c .air.toml

# Frontend (serve with live reload)
cd frontend && npx serve . -l 8080
```

## 📚 Documentation

| Document | Description |
|----------|-------------|
| [Architecture](docs/architecture.md) | System design, data flow, security |
| [API Spec](docs/api-spec.yaml) | OpenAPI 3.0 specification |
| [Deployment](docs/deployment.md) | Docker, Portainer, Cloudflare Tunnel |
| [Game Design](docs/game-design.md) | Mechanics, formulas, balance |
| [Database Schema](docs/database-schema.md) | Tables, RLS, migrations |
| [Frontend Guide](docs/frontend-guide.md) | Module system, state, rendering |
| [Backend Guide](docs/backend-guide.md) | Go patterns, handlers, services |
| [Troubleshooting](docs/troubleshooting.md) | Common issues & fixes |
| [Contributing](docs/CONTRIBUTING.md) | Code style, PR process, testing |

## 🎯 Game Mechanics

### Resources
| Resource | Range | Description |
|----------|-------|-------------|
| Money | 0 - ∞ | Primary currency |
| Sanity | 0 - 100 | Drains over time, affects work |
| GPA | 0.00 - 4.00 | Academic performance |
| Electricity | 0 - 10,000 | Powers electronic items |

### Formulas
```
Passive Income = Σ(item.baseValue × item.level) × 0.01 × PowerModifier
Sanity Drain = 0.5 + (0.1 × TrashCount)
Electricity Drain = 10/tick + Σ(item.electricityCost)
Work Income = Random(5000-10000) × (1 + GPA/4.0)
```

### Gacha
- Cost: 25,000 money
- Weighted RNG with pity system
- Epic guaranteed at 50 rolls, Legendary at 200
- Courier delay: 3 seconds

## 🔧 Configuration

Key environment variables (see `.env.example`):

```bash
# Database
POSTGRES_PASSWORD=secure_password
JWT_SECRET=very_long_random_string

# Supabase
SUPABASE_URL=http://supabase-kong:8000
SUPABASE_SERVICE_KEY=eyJ...
SUPABASE_ANON_KEY=eyJ...

# Backend
REDIS_URL=redis://redis:6379
JWT_SECRET=same_as_above
CORS_ORIGIN=https://ngekos.io

# Cloudflare
CLOUDFLARE_TUNNEL_TOKEN=eyJ...
```

## 📦 Deployment

### Production (Portainer)

1. Push to `main` branch → GitHub Actions builds Docker images
2. Images pushed to GHCR
3. Portainer webhook triggers stack update
4. Cloudflare Tunnel handles SSL & DDoS protection

```bash
# Manual deploy
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

## 🧪 Testing

```bash
# All tests
make test

# Frontend only
cd frontend && npm test

# Backend only
cd backend && go test -race ./...

# E2E tests
cd frontend && npx playwright test
```

## 🤝 Contributing

1. Fork the repo
2. Create feature branch (`feat/amazing-feature`)
3. Commit changes (`feat: add amazing feature`)
4. Push branch & create PR
5. CI must pass + 1 approval

See [CONTRIBUTING.md](docs/CONTRIBUTING.md) for details.

## 📄 License

MIT License - see LICENSE file for details.

## 🙏 Credits

- [Supabase](https://supabase.com/) - Backend-as-a-Service
- [Cloudflare](https://cloudflare.com/) - Tunnel, CDN, DDoS protection
- [Portainer](https://portainer.io/) - Docker management
- [Go](https://golang.org/) - Backend language
- [Nginx](https://nginx.org/) - Static file serving

---

**Ngekos.io** - Built with ❤️ for Indonesian students everywhere