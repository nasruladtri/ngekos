package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/nasruladtri/ngekos/backend/internal/services"
)

type RealtimeHandler struct {
	realtimeSvc *services.RealtimeService
}

func NewRealtimeHandler(realtimeSvc *services.RealtimeService) *RealtimeHandler {
	return &RealtimeHandler{realtimeSvc: realtimeSvc}
}

func (h *RealtimeHandler) Broadcast(c *gin.Context) {
	var req struct {
		Channel string         `json:"channel" binding:"required"`
		Event   string         `json:"event" binding:"required"`
		Payload map[string]any `json:"payload"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request", Code: "INVALID_REQUEST"})
		return
	}

	if err := h.realtimeSvc.Supabase().BroadcastRealtime(c.Request.Context(), req.Channel, req.Event, req.Payload); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Broadcast failed", Code: "BROADCAST_FAILED"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true})
}