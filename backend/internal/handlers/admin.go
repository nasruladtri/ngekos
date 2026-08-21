package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/nasruladtri/ngekos/backend/internal/services"
)

type AdminHandler struct {
	leaderboardSvc *services.LeaderboardService
}

func NewAdminHandler(leaderboardSvc *services.LeaderboardService) *AdminHandler {
	return &AdminHandler{leaderboardSvc: leaderboardSvc}
}

func (h *AdminHandler) RefreshLeaderboards(c *gin.Context) {
	if err := h.leaderboardSvc.RefreshLeaderboards(c.Request.Context()); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to refresh", Code: "REFRESH_FAILED"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

func (h *AdminHandler) GetStats(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status": "ok",
		"stats":  gin.H{},
	})
}