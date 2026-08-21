package repository

import (
	"context"
	"encoding/json"
	"fmt"
	"net/url"

	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/platform/supabase"
)

type GachaRepo interface {
	GetHistory(ctx context.Context, playerID string, page, limit int) ([]models.GachaHistory, int, error)
	LogRoll(ctx context.Context, history *models.GachaHistory) error
	GetPityCount(ctx context.Context, playerID string) (int, error)
}

type gachaRepo struct {
	client *supabase.Client
}

func NewGachaRepo(client *supabase.Client) GachaRepo {
	return &gachaRepo{client: client}
}

func (r *gachaRepo) GetHistory(ctx context.Context, playerID string, page, limit int) ([]models.GachaHistory, int, error) {
	offset := (page - 1) * limit
	path := fmt.Sprintf("/rest/v1/gacha_history?player_id=eq.%s&order=rolled_at.desc&limit=%d&offset=%d&select=*", url.QueryEscape(playerID), limit, offset)

	resp, err := r.client.Get(ctx, path)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()

	var history []models.GachaHistory
	if err := json.NewDecoder(resp.Body).Decode(&history); err != nil {
		return nil, 0, err
	}

	// Get total count
	countResp, err := r.client.Get(ctx, fmt.Sprintf("/rest/v1/gacha_history?player_id=eq.%s&select=count", url.QueryEscape(playerID)))
	if err != nil {
		return history, 0, nil
	}
	defer countResp.Body.Close()

	var count []struct{ Count int `json:"count"` }
	json.NewDecoder(countResp.Body).Decode(&count)
	total := 0
	if len(count) > 0 {
		total = count[0].Count
	}

	return history, total, nil
}

func (r *gachaRepo) LogRoll(ctx context.Context, history *models.GachaHistory) error {
	body, _ := json.Marshal(map[string]any{
		"player_id":   history.PlayerID,
		"item_id":     history.ItemID,
		"rarity":      history.Rarity,
		"cost":        history.Cost,
		"pity_count":  history.PityCount,
		"rolled_at":   history.RolledAt,
	})

	resp, err := r.client.Post(ctx, "/rest/v1/gacha_history", body)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return nil
}

func (r *gachaRepo) GetPityCount(ctx context.Context, playerID string) (int, error) {
	// Get count since last epic/legendary
	resp, err := r.client.Get(ctx, fmt.Sprintf("/rest/v1/gacha_history?player_id=eq.%s&rarity=in.(epic,legendary)&order=rolled_at.desc&limit=1&select=rolled_at", url.QueryEscape(playerID)))
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()

	var lastEpic []struct{ RolledAt string `json:"rolled_at"` }
	json.NewDecoder(resp.Body).Decode(&lastEpic)

	if len(lastEpic) == 0 {
		// Count all rolls
		countResp, _ := r.client.Get(ctx, fmt.Sprintf("/rest/v1/gacha_history?player_id=eq.%s&select=count", url.QueryEscape(playerID)))
		defer countResp.Body.Close()
		var cnt []struct{ Count int `json:"count"` }
		json.NewDecoder(countResp.Body).Decode(&cnt)
		if len(cnt) > 0 {
			return cnt[0].Count, nil
		}
		return 0, nil
	}

	// Count since last epic
	since := lastEpic[0].RolledAt
	countResp, _ := r.client.Get(ctx, fmt.Sprintf("/rest/v1/gacha_history?player_id=eq.%s&rolled_at=gt.%s&select=count", url.QueryEscape(playerID), url.QueryEscape(since)))
	defer countResp.Body.Close()
	var cnt []struct{ Count int `json:"count"` }
	json.NewDecoder(countResp.Body).Decode(&cnt)
	if len(cnt) > 0 {
		return cnt[0].Count, nil
	}
	return 0, nil
}