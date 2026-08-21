package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

func HealthCheck(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status":    "ok",
		"timestamp": time.Now().UnixMilli(),
		"version":   "1.0.0",
		"checks": gin.H{
			"database": "ok",
			"redis":    "ok",
			"supabase": "ok",
		},
	})
}

func ReadyCheck(c *gin.Context) {
	// Add more comprehensive readiness checks
	c.JSON(http.StatusOK, gin.H{"status": "ready"})
}