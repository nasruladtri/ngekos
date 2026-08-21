package repository

import (
	"context"
	"encoding/json"
	"fmt"
	"net/url"
	"strings"
	"time"

	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/platform/supabase"
)

type RoomRepo interface {
	GetByPlayerID(ctx context.Context, playerID string) (*models.Room, error)
	GetByOwnerID(ctx context.Context, ownerID string) (*models.Room, error)
	Save(ctx context.Context, room *models.Room) error
	PlaceItem(ctx context.Context, playerID string, item models.PlacedItem) error
	RemoveItem(ctx context.Context, playerID, itemID string) error
}

type roomRepo struct {
	client *supabase.Client
}

func NewRoomRepo(client *supabase.Client) RoomRepo {
	return &roomRepo{client: client}
}

func (r *roomRepo) GetByPlayerID(ctx context.Context, playerID string) (*models.Room, error) {
	return r.get(ctx, "player_id", playerID)
}

func (r *roomRepo) GetByOwnerID(ctx context.Context, ownerID string) (*models.Room, error) {
	return r.get(ctx, "player_id", ownerID)
}

func (r *roomRepo) get(ctx context.Context, col, val string) (*models.Room, error) {
	resp, err := r.client.Get(ctx, fmt.Sprintf("/rest/v1/rooms?%s=eq.%s&select=*", col, url.QueryEscape(val)))
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var rooms []struct {
		PlayerID  string          `json:"player_id"`
		GridSize  int             `json:"grid_size"`
		GridData  json.RawMessage `json:"grid_data"`
		UpdatedAt time.Time       `json:"updated_at"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&rooms); err != nil {
		return nil, err
	}
	if len(rooms) == 0 {
		return &models.Room{
			PlayerID: val,
			GridSize: 4,
			GridData: models.GridData{PlacedItems: []models.PlacedItem{}, Version: 1},
		}, nil
	}

	var gridData models.GridData
	json.Unmarshal(rooms[0].GridData, &gridData)
	if gridData.PlacedItems == nil {
		gridData.PlacedItems = []models.PlacedItem{}
	}
	if gridData.Version == 0 {
		gridData.Version = 1
	}

	return &models.Room{
		PlayerID:  rooms[0].PlayerID,
		GridSize:  rooms[0].GridSize,
		GridData:  gridData,
		UpdatedAt: rooms[0].UpdatedAt,
	}, nil
}

func (r *roomRepo) Save(ctx context.Context, room *models.Room) error {
	gridDataJSON, _ := json.Marshal(room.GridData)
	room.UpdatedAt = time.Now()

	body, _ := json.Marshal(map[string]any{
		"grid_size":  room.GridSize,
		"grid_data":  json.RawMessage(gridDataJSON),
		"updated_at": room.UpdatedAt,
	})

	resp, err := r.client.Patch(ctx, fmt.Sprintf("/rest/v1/rooms?player_id=eq.%s", url.QueryEscape(room.PlayerID)), body)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode == 404 {
		// Create if not exists
		body, _ = json.Marshal(map[string]any{
			"player_id":  room.PlayerID,
			"grid_size":  room.GridSize,
			"grid_data":  json.RawMessage(gridDataJSON),
			"created_at": time.Now(),
			"updated_at": time.Now(),
		})
		resp, err = r.client.Post(ctx, "/rest/v1/rooms", body)
		if err != nil {
			return err
		}
		defer resp.Body.Close()
	}
	return nil
}

func (r *roomRepo) PlaceItem(ctx context.Context, playerID string, item models.PlacedItem) error {
	room, err := r.GetByPlayerID(ctx, playerID)
	if err != nil {
		return err
	}

	// Add item
	room.GridData.PlacedItems = append(room.GridData.PlacedItems, item)
	room.GridData.Version++

	return r.Save(ctx, room)
}

func (r *roomRepo) RemoveItem(ctx context.Context, playerID, itemID string) error {
	room, err := r.GetByPlayerID(ctx, playerID)
	if err != nil {
		return err
	}

	// Remove item (first match)
	newItems := make([]models.PlacedItem, 0, len(room.GridData.PlacedItems))
	found := false
	for _, item := range room.GridData.PlacedItems {
		if item.ID == itemID && !found {
			found = true
			continue
		}
		newItems = append(newItems, item)
	}

	if !found {
		return fmt.Errorf("item not found in room")
	}

	room.GridData.PlacedItems = newItems
	room.GridData.Version++
	return r.Save(ctx, room)
}