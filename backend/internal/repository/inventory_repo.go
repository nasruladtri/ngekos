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

type InventoryRepo interface {
	GetByPlayerID(ctx context.Context, playerID string) ([]models.InventoryItem, error)
	Add(ctx context.Context, playerID, itemID string, quantity int) error
	Remove(ctx context.Context, playerID, itemID string, quantity int) error
	GetQuantity(ctx context.Context, playerID, itemID string) (int, error)
}

type inventoryRepo struct {
	client *supabase.Client
}

func NewInventoryRepo(client *supabase.Client) InventoryRepo {
	return &inventoryRepo{client: client}
}

func (r *inventoryRepo) GetByPlayerID(ctx context.Context, playerID string) ([]models.InventoryItem, error) {
	resp, err := r.client.Get(ctx, fmt.Sprintf("/rest/v1/inventory_items?player_id=eq.%s&select=*", url.QueryEscape(playerID)))
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var items []models.InventoryItem
	if err := json.NewDecoder(resp.Body).Decode(&items); err != nil {
		return nil, err
	}
	return items, nil
}

func (r *inventoryRepo) Add(ctx context.Context, playerID, itemID string, quantity int) error {
	// Try upsert
	body, _ := json.Marshal(map[string]any{
		"player_id":  playerID,
		"item_id":    itemID,
		"quantity":   quantity,
		"acquired_at": time.Now(),
	})

	resp, err := r.client.Post(ctx, "/rest/v1/inventory_items", body)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode == 409 {
		// Conflict - update quantity
		return r.incrementQuantity(ctx, playerID, itemID, quantity)
	}
	return nil
}

func (r *inventoryRepo) incrementQuantity(ctx context.Context, playerID, itemID string, qty int) error {
	// PostgREST doesn't support direct increment, so we read-modify-write
	current, err := r.GetQuantity(ctx, playerID, itemID)
	if err != nil {
		return err
	}

	body, _ := json.Marshal(map[string]any{
		"quantity": current + qty,
	})

	resp, err := r.client.Patch(ctx, fmt.Sprintf("/rest/v1/inventory_items?player_id=eq.%s&item_id=eq.%s", url.QueryEscape(playerID), url.QueryEscape(itemID)), body)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return nil
}

func (r *inventoryRepo) Remove(ctx context.Context, playerID, itemID string, quantity int) error {
	current, err := r.GetQuantity(ctx, playerID, itemID)
	if err != nil {
		return err
	}

	newQty := current - quantity
	if newQty <= 0 {
		// Delete row
		resp, err := r.client.Delete(ctx, fmt.Sprintf("/rest/v1/inventory_items?player_id=eq.%s&item_id=eq.%s", url.QueryEscape(playerID), url.QueryEscape(itemID)))
		if err != nil {
			return err
		}
		defer resp.Body.Close()
		return nil
	}

	body, _ := json.Marshal(map[string]any{"quantity": newQty})
	resp, err := r.client.Patch(ctx, fmt.Sprintf("/rest/v1/inventory_items?player_id=eq.%s&item_id=eq.%s", url.QueryEscape(playerID), url.QueryEscape(itemID)), body)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return nil
}

func (r *inventoryRepo) GetQuantity(ctx context.Context, playerID, itemID string) (int, error) {
	resp, err := r.client.Get(ctx, fmt.Sprintf("/rest/v1/inventory_items?player_id=eq.%s&item_id=eq.%s&select=quantity", url.QueryEscape(playerID), url.QueryEscape(itemID)))
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()

	var items []struct{ Quantity int `json:"quantity"` }
	if err := json.NewDecoder(resp.Body).Decode(&items); err != nil {
		return 0, err
	}
	if len(items) == 0 {
		return 0, nil
	}
	return items[0].Quantity, nil
}