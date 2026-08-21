package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/services"
)

type RoomHandler struct {
	roomSvc *services.RoomService
}

func NewRoomHandler(roomSvc *services.RoomService) *RoomHandler {
	return &RoomHandler{roomSvc: roomSvc}
}

func (h *RoomHandler) GetRoom(c *gin.Context) {
	userID := GetUserID(c)
	ownerID := c.Query("owner_id")

	room, err := h.roomSvc.GetRoom(c.Request.Context(), userID, ownerID)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{Error: "Room not found", Code: "ROOM_NOT_FOUND"})
		return
	}

	c.JSON(http.StatusOK, room)
}

func (h *RoomHandler) SaveRoom(c *gin.Context) {
	userID := GetUserID(c)

	var req models.RoomUpdate
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request", Code: "INVALID_REQUEST"})
		return
	}

	gridData := models.GridData{
		PlacedItems: req.GridData.PlacedItems,
		Version:     req.GridData.Version,
	}

	if err := h.roomSvc.SaveRoom(c.Request.Context(), userID, gridData); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to save room", Code: "SAVE_FAILED"})
		return
	}

	room, _ := h.roomSvc.GetRoom(c.Request.Context(), userID, "")
	c.JSON(http.StatusOK, room)
}

func (h *RoomHandler) PatchRoom(c *gin.Context) {
	userID := GetUserID(c)

	var req models.RoomUpdate
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request", Code: "INVALID_REQUEST"})
		return
	}

	// For PATCH, we'd merge with existing - simplified to full replace for now
	gridData := models.GridData{
		PlacedItems: req.GridData.PlacedItems,
		Version:     req.GridData.Version,
	}

	if err := h.roomSvc.SaveRoom(c.Request.Context(), userID, gridData); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to update room", Code: "UPDATE_FAILED"})
		return
	}

	room, _ := h.roomSvc.GetRoom(c.Request.Context(), userID, "")
	c.JSON(http.StatusOK, room)
}

func (h *RoomHandler) PlaceItem(c *gin.Context) {
	userID := GetUserID(c)

	var req models.PlaceItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request", Code: "INVALID_REQUEST"})
		return
	}

	item, err := h.roomSvc.PlaceItem(c.Request.Context(), userID, req)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "PLACE_FAILED"})
		return
	}

	c.JSON(http.StatusCreated, item)
}

func (h *RoomHandler) RemoveItem(c *gin.Context) {
	userID := GetUserID(c)
	itemID := c.Param("itemId")

	if err := h.roomSvc.RemoveItem(c.Request.Context(), userID, itemID); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "REMOVE_FAILED"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true})
}

func (h *RoomHandler) StartVisit(c *gin.Context) {
	userID := GetUserID(c)

	var req models.VisitRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request", Code: "INVALID_REQUEST"})
		return
	}

	if req.OwnerID == userID {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "Cannot visit own room", Code: "SELF_VISIT"})
		return
	}

	room, err := h.roomSvc.GetRoom(c.Request.Context(), userID, req.OwnerID)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{Error: "Room not found", Code: "ROOM_NOT_FOUND"})
		return
	}

	// In a real implementation, create room_visits record
	c.JSON(http.StatusOK, gin.H{
		"visit_id": 1,
		"room":     room,
		"owner":    gin.H{"user_id": req.OwnerID},
	})
}

func (h *RoomHandler) EndVisit(c *gin.Context) {
	// In a real implementation, update room_visits record
	c.JSON(http.StatusOK, gin.H{"success": true})
}