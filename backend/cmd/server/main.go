package main

import (
	"context"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/nasruladtri/ngekos/backend/internal/config"
	"github.com/nasruladtri/ngekos/backend/internal/handlers"
	"github.com/nasruladtri/ngekos/backend/internal/middleware"
	"github.com/nasruladtri/ngekos/backend/internal/platform/redis"
	"github.com/nasruladtri/ngekos/backend/internal/platform/sentry"
	"github.com/nasruladtri/ngekos/backend/internal/platform/supabase"
	"github.com/nasruladtri/ngekos/backend/internal/repository"
	"github.com/nasruladtri/ngekos/backend/internal/services"
	"github.com/rs/zerolog/log"
)

var version = "dev"

func main() {
	cfg := config.Load()

	// Initialize Sentry
	if cfg.SentryDSN != "" {
		sentry.Init(cfg.SentryDSN, cfg.GinMode)
		defer sentry.Flush(2 * time.Second)
	}

	// Platform clients
	supabaseClient := supabase.NewClient(cfg.SupabaseURL, cfg.SupabaseServiceKey)
	redisClient := redis.NewClient(cfg.RedisURL)
	defer redisClient.Close()

	// Repositories
	playerRepo := repository.NewPlayerRepo(supabaseClient)
	roomRepo := repository.NewRoomRepo(supabaseClient)
	inventoryRepo := repository.NewInventoryRepo(supabaseClient)
	gachaRepo := repository.NewGachaRepo(supabaseClient)

	// Services
	economySvc := services.NewEconomyService(playerRepo, inventoryRepo)
	gachaSvc := services.NewGachaService(playerRepo, inventoryRepo, gachaRepo, supabaseClient)
	roomSvc := services.NewRoomService(roomRepo, playerRepo, inventoryRepo)
	leaderboardSvc := services.NewLeaderboardService(playerRepo)
	realtimeSvc := services.NewRealtimeService(supabaseClient)

	// Handlers
	playerH := handlers.NewPlayerHandler(economySvc, gachaSvc, leaderboardSvc)
	roomH := handlers.NewRoomHandler(roomSvc)
	realtimeH := handlers.NewRealtimeHandler(realtimeSvc)
	adminH := handlers.NewAdminHandler(leaderboardSvc)

	// Gin setup
	if cfg.GinMode == "release" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.New()

	// Middleware chain
	r.Use(middleware.Recovery())
	r.Use(middleware.RequestID())
	r.Use(middleware.Logging())
	r.Use(middleware.CORS(cfg.CorsOrigin))
	r.Use(middleware.RateLimit(redisClient))

	// Health checks (no auth)
	r.GET("/health", handlers.HealthCheck)
	r.GET("/ready", handlers.ReadyCheck)

	// Auth routes (handled by Supabase, but we proxy for CORS)
	auth := r.Group("/api/v1/auth")
	{
		auth.POST("/register", handlers.RegisterProxy(supabaseClient))
		auth.POST("/login", handlers.LoginProxy(supabaseClient))
		auth.POST("/refresh", handlers.RefreshProxy(supabaseClient))
	}

	// Protected API routes
	api := r.Group("/api/v1")
	api.Use(middleware.RequireAuth(cfg.JWTSecret, supabaseClient.JWKS()))
	{
		// Player
		api.GET("/me", playerH.GetMe)
		api.PATCH("/me", playerH.UpdateMe)
		api.POST("/me/work", playerH.Work)
		api.POST("/me/gacha", playerH.Gacha)
		api.GET("/me/gacha/history", playerH.GachaHistory)
		api.GET("/me/inventory", playerH.GetInventory)

		// Room
		api.GET("/room", roomH.GetRoom)
		api.PUT("/room", roomH.SaveRoom)
		api.PATCH("/room", roomH.PatchRoom)
		api.POST("/room/items", roomH.PlaceItem)
		api.DELETE("/room/items/:itemId", roomH.RemoveItem)
		api.POST("/room/visit", roomH.StartVisit)
		api.DELETE("/room/visit/:visitId", roomH.EndVisit)

		// Leaderboard
		api.GET("/leaderboard/money", playerH.LeaderboardMoney)
		api.GET("/leaderboard/gpa", playerH.LeaderboardGPA)

		// Realtime (internal)
		api.POST("/realtime/broadcast", realtimeH.Broadcast)
	}

	// Admin routes (service key auth)
	admin := r.Group("/api/v1/admin")
	admin.Use(middleware.RequireServiceKey(cfg.SupabaseServiceKey))
	{
		admin.POST("/leaderboard/refresh", adminH.RefreshLeaderboards)
		admin.GET("/stats", adminH.GetStats)
	}

	// Start server
	go func() {
		log.Info().Str("port", cfg.Port).Msg("Starting server")
		if err := r.Run(":" + cfg.Port); err != nil {
			log.Fatal().Err(err).Msg("Server failed")
		}
	}()

	// Graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Info().Msg("Shutting down server...")
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	// TODO: Add graceful shutdown for HTTP server
	_ = ctx
	log.Info().Msg("Server stopped")
}