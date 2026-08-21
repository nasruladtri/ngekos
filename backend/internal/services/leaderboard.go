package services

import (
	"context"
	"fmt"

	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/platform/supabase"
	"github.com/nasruladtri/ngekos/backend/internal/repository"
)

type LeaderboardService struct {
	playerRepo repository.PlayerRepo
	supabase   *supabase.Client
}

func NewLeaderboardService(playerRepo repository.PlayerRepo, supabaseClient *supabase.Client) *LeaderboardService {
	return &LeaderboardService{
		playerRepo: playerRepo,
		supabase:   supabaseClient,
	}
}

func (s *LeaderboardService) GetMoneyLeaderboard(ctx context.Context, page, limit int) ([]models.LeaderboardEntry, int, error) {
	// Try materialized view first
	resp, err := s.supabase.Get(ctx, fmt.Sprintf("/rest/v1/leaderboard_money?select=*&limit=%d&offset=%d", limit, (page-1)*limit))
	if err == nil {
		defer resp.Body.Close()
		var entries []models.LeaderboardEntry
		if err := json.NewDecoder(resp.Body).Decode(&entries); err == nil {
			// Get total
			countResp, _ := s.supabase.Get(ctx, "/rest/v1/leaderboard_money?select=count")
			defer countResp.Body.Close()
			var cnt []struct{ Count int `json:"count"` }
			json.NewDecoder(countResp.Body).Decode(&cnt)
			total := 0
			if len(cnt) > 0 {
				total = cnt[0].Count
			}
			return entries, total, nil
		}
	}

	// Fallback to direct query
	return s.getMoneyLeaderboardFallback(ctx, page, limit)
}

func (s *LeaderboardService) GetGPALeaderboard(ctx context.Context, page, limit int) ([]models.LeaderboardEntry, int, error) {
	resp, err := s.supabase.Get(ctx, fmt.Sprintf("/rest/v1/leaderboard_gpa?select=*&limit=%d&offset=%d", limit, (page-1)*limit))
	if err == nil {
		defer resp.Body.Close()
		var entries []models.LeaderboardEntry
		if err := json.NewDecoder(resp.Body).Decode(&entries); err == nil {
			countResp, _ := s.supabase.Get(ctx, "/rest/v1/leaderboard_gpa?select=count")
			defer countResp.Body.Close()
			var cnt []struct{ Count int `json:"count"` }
			json.NewDecoder(countResp.Body).Decode(&cnt)
			total := 0
			if len(cnt) > 0 {
				total = cnt[0].Count
			}
			return entries, total, nil
		}
	}

	return s.getGPALeaderboardFallback(ctx, page, limit)
}

func (s *LeaderboardService) getMoneyLeaderboardFallback(ctx context.Context, page, limit int) ([]models.LeaderboardEntry, int, error) {
	offset := (page - 1) * limit
	path := fmt.Sprintf("/rest/v1/players?select=user_id,username,money&money=gt.0&order=money.desc&limit=%d&offset=%d", limit, offset)

	resp, err := s.supabase.Get(ctx, path)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()

	var players []struct {
		UserID   string `json:"user_id"`
		Username string `json:"username"`
		Money    int64  `json:"money"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&players); err != nil {
		return nil, 0, err
	}

	entries := make([]models.LeaderboardEntry, len(players))
	for i, p := range players {
		entries[i] = models.LeaderboardEntry{
			Rank:     (page-1)*limit + i + 1,
			UserID:   p.UserID,
			Username: p.Username,
			Value:    float64(p.Money),
		}
	}

	// Get total
	countResp, _ := s.supabase.Get(ctx, "/rest/v1/players?money=gt.0&select=count")
	defer countResp.Body.Close()
	var cnt []struct{ Count int `json:"count"` }
	json.NewDecoder(countResp.Body).Decode(&cnt)
	total := 0
	if len(cnt) > 0 {
		total = cnt[0].Count
	}

	return entries, total, nil
}

func (s *LeaderboardService) getGPALeaderboardFallback(ctx context.Context, page, limit int) ([]models.LeaderboardEntry, int, error) {
	offset := (page - 1) * limit
	path := fmt.Sprintf("/rest/v1/players?select=user_id,username,gpa&gpa=gt.0&order=gpa.desc&limit=%d&offset=%d", limit, offset)

	resp, err := s.supabase.Get(ctx, path)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()

	var players []struct {
		UserID   string  `json:"user_id"`
		Username string  `json:"username"`
		GPA      float64 `json:"gpa"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&players); err != nil {
		return nil, 0, err
	}

	entries := make([]models.LeaderboardEntry, len(players))
	for i, p := range players {
		entries[i] = models.LeaderboardEntry{
			Rank:     (page-1)*limit + i + 1,
			UserID:   p.UserID,
			Username: p.Username,
			Value:    p.GPA,
		}
	}

	countResp, _ := s.supabase.Get(ctx, "/rest/v1/players?gpa=gt.0&select=count")
	defer countResp.Body.Close()
	var cnt []struct{ Count int `json:"count"` }
	json.NewDecoder(countResp.Body).Decode(&cnt)
	total := 0
	if len(cnt) > 0 {
		total = cnt[0].Count
	}

	return entries, total, nil
}

func (s *LeaderboardService) RefreshLeaderboards(ctx context.Context) error {
	// Call Postgres function to refresh materialized views
	_, err := s.supabase.Post(ctx, "/rest/v1/rpc/refresh_leaderboards", nil)
	return err
}