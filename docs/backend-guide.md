# Backend Development Guide

## Architecture

```
backend/
├── cmd/server/main.go           # Entry point, DI wiring
├── internal/
│   ├── config/                  # Viper config
│   ├── auth/                    # JWT validation, middleware
│   ├── handlers/                # HTTP layer (thin)
│   ├── services/                # Business logic
│   ├── models/                  # Domain types
│   ├── middleware/              # HTTP middleware chain
│   ├── repository/              # Data access interfaces
│   └── platform/                # External clients (Supabase, Redis, Sentry)
├── migrations/                  # SQL migrations
└── tests/
```

## Key Patterns

### Dependency Injection (Manual)

```go
// cmd/server/main.go
func main() {
    cfg := config.Load()
    
    // Platform clients
    supabase := platform.NewSupabaseClient(cfg)
    redis := platform.NewRedisClient(cfg)
    sentry := platform.NewSentryClient(cfg)
    
    // Repositories
    playerRepo := repository.NewPlayerRepo(supabase)
    roomRepo := repository.NewRoomRepo(supabase)
    
    // Services
    economySvc := services.NewEconomyService(playerRepo)
    gachaSvc := services.NewGachaService(playerRepo, supabase)
    roomSvc := services.NewRoomService(roomRepo, playerRepo)
    
    // Handlers
    playerH := handlers.NewPlayerHandler(economySvc, gachaSvc)
    roomH := handlers.NewRoomHandler(roomSvc)
    
    // Router
    r := gin.New()
    r.Use(middleware.Recovery(), middleware.RequestID(), middleware.Logging())
    r.Use(middleware.CORS(cfg), middleware.RateLimit(redis))
    
    api := r.Group("/api/v1")
    api.Use(middleware.RequireAuth(supabase)) // JWT validation
    {
        api.GET("/me", playerH.GetMe)
        api.PATCH("/me", playerH.UpdateMe)
        api.POST("/me/work", playerH.Work)
        api.POST("/me/gacha", playerH.Gacha)
        api.GET("/room", roomH.GetRoom)
        api.PUT("/room", roomH.SaveRoom)
        // ...
    }
    
    r.Run(":" + cfg.Port)
}
```

### Repository Pattern

```go
// internal/repository/player_repo.go
type PlayerRepo interface {
    GetByID(ctx context.Context, userID string) (*models.Player, error)
    Update(ctx context.Context, p *models.Player) error
    UpdateStats(ctx context.Context, userID string, delta models.PlayerDelta) error
}

type playerRepo struct {
    client *platform.SupabaseClient
}

func NewPlayerRepo(client *platform.SupabaseClient) PlayerRepo {
    return &playerRepo{client: client}
}

func (r *playerRepo) GetByID(ctx context.Context, userID string) (*models.Player, error) {
    // Use Supabase REST API with service key
    resp, err := r.client.From("players").Select("*").Eq("user_id", userID).Single()
    // ...
}
```

### Service Layer (Pure Business Logic)

```go
// internal/services/economy.go
func (s *EconomyService) ProcessWork(ctx context.Context, userID string) (*WorkResult, error) {
    player, err := s.playerRepo.GetByID(ctx, userID)
    if err != nil { return nil, err }
    
    if player.Sanity < 5 {
        return nil, ErrNotEnoughSanity
    }
    
    gained := rand.Intn(5000) + 5000
    multiplier := 1.0 + (player.GPA / 4.0)
    gained = int(float64(gained) * multiplier)
    
    delta := models.PlayerDelta{
        Money:   gained,
        Sanity:  -5,
    }
    
    if err := s.playerRepo.UpdateStats(ctx, userID, delta); err != nil {
        return nil, err
    }
    
    // Broadcast leaderboard update
    s.realtime.BroadcastLeaderboardMoney(ctx)
    
    return &WorkResult{
        MoneyGained: gained,
        SanityLost:  5,
        NewMoney:    player.Money + gained,
        NewSanity:   player.Sanity - 5,
    }, nil
}
```

### Handler Layer (Thin HTTP Binding)

```go
// internal/handlers/player.go
func (h *PlayerHandler) Work(c *gin.Context) {
    userID := middleware.GetUserID(c)
    
    result, err := h.economySvc.ProcessWork(c.Request.Context(), userID)
    if err != nil {
        middleware.AbortWithError(c, err)
        return
    }
    
    c.JSON(http.StatusOK, result)
}
```

## Auth Middleware

```go
// internal/auth/middleware.go
func RequireAuth(supabase *platform.SupabaseClient) gin.HandlerFunc {
    return func(c *gin.Context) {
        token := strings.TrimPrefix(c.GetHeader("Authorization"), "Bearer ")
        if token == "" {
            c.AbortWithStatusJSON(401, Error{Code: "AUTH_001", Message: "Missing token"})
            return
        }
        
        claims, err := auth.ValidateJWT(token, supabase.JWKS())
        if err != nil {
            c.AbortWithStatusJSON(401, Error{Code: "AUTH_002", Message: "Invalid token"})
            return
        }
        
        c.Set("user_id", claims.Subject)
        c.Set("claims", claims)
        c.Next()
    }
}
```

## Configuration

```go
// internal/config/config.go
type Config struct {
    Port            string `mapstructure:"PORT"`
    SupabaseURL     string `mapstructure:"SUPABASE_URL"`
    SupabaseServiceKey string `mapstructure:"SUPABASE_SERVICE_KEY"`
    JWTSecret       string `mapstructure:"JWT_SECRET"`
    RedisURL        string `mapstructure:"REDIS_URL"`
    SentryDSN       string `mapstructure:"SENTRY_DSN"`
    GinMode         string `mapstructure:"GIN_MODE"`
    CorsOrigin      string `mapstructure:"CORS_ORIGIN"`
}

func Load() *Config {
    viper.AutomaticEnv()
    viper.SetDefault("PORT", "3000")
    viper.SetDefault("GIN_MODE", "release")
    // ...
    var cfg Config
    viper.Unmarshal(&cfg)
    return &cfg
}
```

## Running Locally

```bash
# Dev with hot reload (air)
cd backend && air -c .air.toml

# Or direct
go run ./cmd/server

# Tests
go test -race -cover ./...

# Build
CGO_ENABLED=0 go build -o server ./cmd/server
```

## Database Access

- **Supabase REST**: Via `platform.SupabaseClient` (service key, bypasses RLS)
- **Raw SQL**: For migrations, complex queries via `database/sql` + pgx
- **Realtime**: Broadcast via Supabase Realtime HTTP API

## Error Handling

```go
// Standard error types
var (
    ErrNotFound          = errors.New("not found")
    ErrUnauthorized      = errors.New("unauthorized")
    ErrInsufficientFunds = errors.New("insufficient funds")
    ErrCollision         = errors.New("placement collision")
)

// Middleware maps errors to HTTP status
func AbortWithError(c *gin.Context, err error) {
    switch {
    case errors.Is(err, ErrNotFound):
        c.AbortWithStatusJSON(404, Error{Code: "NOT_FOUND", Message: err.Error()})
    case errors.Is(err, ErrUnauthorized):
        c.AbortWithStatusJSON(401, Error{Code: "UNAUTHORIZED", Message: err.Error()})
    case errors.Is(err, ErrInsufficientFunds):
        c.AbortWithStatusJSON(400, Error{Code: "INSUFFICIENT_FUNDS", Message: err.Error()})
    default:
        log.Error().Err(err).Msg("Internal error")
        c.AbortWithStatusJSON(500, Error{Code: "INTERNAL", Message: "Internal server error"})
    }
}
```

## Testing Strategy

| Type | Tool | Location |
|------|------|----------|
| Unit | `testing` + `testify` | `internal/*/..._test.go` |
| Integration | `testcontainers` | `tests/integration/` |
| Contract | `pact` | `tests/contract/` |

```bash
# Run all tests with coverage
go test -race -coverprofile=coverage.out ./...

# Integration tests (needs Docker)
go test -tags=integration ./tests/integration/...
```