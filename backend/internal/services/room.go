package services

import (
	"context"
	"fmt"

	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/repository"
)

type RoomService struct {
	roomRepo      repository.RoomRepo
	playerRepo    repository.PlayerRepo
	inventoryRepo repository.InventoryRepo
	itemDefs      map[string]ItemDef
}

type ItemDef struct {
	Width  int
	Height int
}

func NewRoomService(roomRepo repository.RoomRepo, playerRepo repository.PlayerRepo, inventoryRepo repository.InventoryRepo) *RoomService {
	s := &RoomService{
		roomRepo:      roomRepo,
		playerRepo:    playerRepo,
		inventoryRepo: inventoryRepo,
		itemDefs:      make(map[string]ItemDef),
	}
	s.loadItemDefs()
	return s
}

func (s *RoomService) loadItemDefs() {
	s.itemDefs = map[string]ItemDef{
		"id_kardus":     {Width: 1, Height: 1},
		"id_botol":      {Width: 1, Height: 1},
		"id_tanaman":    {Width: 1, Height: 1},
		"id_lampu":      {Width: 1, Height: 1},
		"id_meja":       {Width: 2, Height: 1},
		"id_kursi":      {Width: 1, Height: 1},
		"id_kipas":      {Width: 1, Height: 1},
		"id_kulkas":     {Width: 1, Height: 2},
		"id_pc_kentang": {Width: 2, Height: 1},
		"id_ranjang":    {Width: 2, Height: 2},
		"id_ac":         {Width: 1, Height: 2},
		"id_laptop":     {Width: 1, Height: 1},
		"id_solar":      {Width: 2, Height: 1},
		"id_gen":        {Width: 1, Height: 2},
		"id_waifu":      {Width: 1, Height: 1},
	}
}

func (s *RoomService) GetRoom(ctx context.Context, userID, ownerID string) (*models.Room, error) {
	if ownerID != "" && ownerID != userID {
		// Check if visiting
		// For now, allow viewing any room
		return s.roomRepo.GetByOwnerID(ctx, ownerID)
	}
	return s.roomRepo.GetByPlayerID(ctx, userID)
}

func (s *RoomService) SaveRoom(ctx context.Context, userID string, gridData models.GridData) error {
	room := &models.Room{
		PlayerID: userID,
		GridSize: 4, // Default, could be stored
		GridData: gridData,
	}
	return s.roomRepo.Save(ctx, room)
}

func (s *RoomService) PlaceItem(ctx context.Context, userID string, req models.PlaceItemRequest) (*models.PlacedItem, error) {
	// Check inventory
	hasItem, err := s.inventoryRepo.GetQuantity(ctx, userID, req.ItemID)
	if err != nil || hasItem <= 0 {
		return nil, fmt.Errorf("item not in inventory")
	}

	// Get room
	room, err := s.roomRepo.GetByPlayerID(ctx, userID)
	if err != nil {
		return nil, err
	}

	// Validate placement
	if err := s.validatePlacement(room, req); err != nil {
		return nil, err
	}

	// Remove from inventory
	if err := s.inventoryRepo.Remove(ctx, userID, req.ItemID, 1); err != nil {
		return nil, err
	}

	// Place item
	item := models.PlacedItem{
		ID:       req.ItemID,
		X:        req.X,
		Y:        req.Y,
		Rotation: req.Rotation,
	}
	if err := s.roomRepo.PlaceItem(ctx, userID, item); err != nil {
		// Rollback inventory
		s.inventoryRepo.Add(ctx, userID, req.ItemID, 1)
		return nil, err
	}

	return &item, nil
}

func (s *RoomService) RemoveItem(ctx context.Context, userID, itemID string) error {
	// Get room
	room, err := s.roomRepo.GetByPlayerID(ctx, userID)
	if err != nil {
		return err
	}

	// Find item
	found := false
	for _, item := range room.GridData.PlacedItems {
		if item.ID == itemID {
			found = true
			break
		}
	}
	if !found {
		return fmt.Errorf("item not found in room")
	}

	// Remove from room
	if err := s.roomRepo.RemoveItem(ctx, userID, itemID); err != nil {
		return err
	}

	// Return to inventory
	def := s.itemDefs[itemID]
	if def.Width > 0 || def.Height > 0 { // Valid item
		return s.inventoryRepo.Add(ctx, userID, itemID, 1)
	}

	return nil
}

func (s *RoomService) validatePlacement(room *models.Room, req models.PlaceItemRequest) error {
	def, ok := s.itemDefs[req.ItemID]
	if !ok {
		return fmt.Errorf("invalid item")
	}

	w, h := def.Width, def.Height
	if req.Rotation%2 != 0 {
		w, h = h, w
	}

	// Bounds check
	if req.X < 0 || req.Y < 0 || req.X+w > room.GridSize || req.Y+h > room.GridSize {
		return fmt.Errorf("item out of bounds")
	}

	// Collision check
	for _, placed := range room.GridData.PlacedItems {
		pDef, ok := s.itemDefs[placed.ID]
		if !ok {
			continue
		}

		pw, ph := pDef.Width, pDef.Height
		if placed.Rotation%2 != 0 {
			pw, ph = ph, pw
		}

		if rectsOverlap(req.X, req.Y, w, h, placed.X, placed.Y, pw, ph) {
			return fmt.Errorf("collision with existing item")
		}
	}

	return nil
}

func rectsOverlap(x1, y1, w1, h1, x2, y2, w2, h2 int) bool {
	return x1 < x2+w2 && x1+w1 > x2 && y1 < y2+h2 && y1+h1 > y2
}