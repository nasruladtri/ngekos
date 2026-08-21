package handlers

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/services"
)

type PlayerHandler struct {
	economySvc    *services.EconomyService
	gachaSvc      *services.GachaService
	leaderboardSvc *services.LeaderboardService
}

func NewPlayerHandler(economySvc *services.EconomyService, gachaSvc *services.GachaService, leaderboardSvc *services.LeaderboardService) *PlayerHandler {
	return &PlayerHandler{
		economySvc:     economySvc,
		gachaSvc:       gachaSvc,
		leaderboardSvc: leaderboardSvc,
	}
}

func (h *PlayerHandler) GetMe(c *gin.Context) {
	userID := GetUserID(c)

	player, err := h.economySvc.PlayerRepo().GetByID(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{Error: "Not found", Code: "PLAYER_NOT_FOUND"})
		return
	}

	// Get inventory and room (simplified)
	c.JSON(http.StatusOK, models.PlayerState{
		Player: player,
		// Inventory and room would be fetched here
	})
}

func (h *PlayerHandler) UpdateMe(c *gin.Context) {
	userID := GetUserID(c)

	var req models.PlayerUpdate
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request", Code: "INVALID_REQUEST"})
		return
	}

	delta := models.PlayerDelta{
		Money:       req.Money,
		Sanity:      req.Sanity,
		GPA:         req.GPA,
		Electricity: req.Electricity,
	}

	if err := h.economySvc.PlayerRepo().UpdateStats(c.Request.Context(), userID, delta); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Update failed", Code: "UPDATE_FAILED"})
		return
	}

	player, _ := h.economySvc.PlayerRepo().GetByID(c.Request.Context(), userID)
	c.JSON(http.StatusOK, player)
}

func (h *PlayerHandler) Work(c *gin.Context) {
	userID := GetUserID(c)

	result, err := h.economySvc.ProcessWork(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "WORK_FAILED"})
		return
	}

	c.JSON(http.StatusOK, result)
}

func (h *PlayerHandler) Gacha(c *gin.Context) {
	userID := GetUserID(c)

	result, err := h.gachaSvc.RollGacha(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "GACHA_FAILED"})
		return
	}

	c.JSON(http.StatusOK, result)
}

func (h *PlayerHandler) GachaHistory(c *gin.Context) {
	userID := GetUserID(c)

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))

	history, total, err := h.gachaSvc.GachaRepo().GetHistory(c.Request.Context(), userID, page, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch history", Code: "HISTORY_FAILED"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"history":   history,
		"total":     total,
		"page":      page,
		"limit":     limit,
		"total_pages": (total + limit - 1) / limit,
	})
}

func (h *PlayerHandler) GetInventory(c *gin.Context) {
	userID := GetUserID(c)

	items, err := h.economySvc.InventoryRepo().GetByPlayerID(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch inventory", Code: "INVENTORY_FAILED"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *PlayerHandler) LeaderboardMoney(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))

	entries, total, err := h.leaderboardSvc.GetMoneyLeaderboard(c.Request.Context(), page, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch leaderboard", Code: "LEADERBOARD_FAILED"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"leaderboard": entries,
		"pagination": gin.H{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": (total + limit - 1) / limit,
		},
	})
}

func (h *PlayerHandler) LeaderboardGPA(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))

	entries, total, err := h.leaderboardSvc.GetGPALeaderboard(c.Request.Context(), page, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch leaderboard", Code: "LEADERBOARD_FAILED"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"leaderboard": entries,
		"pagination": gin.H{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": (total + limit - 1) / limit,
		},
	})
}