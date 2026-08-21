package repository

import (
	"context"
	"encoding/json"
	"fmt"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/platform/supabase"
)

type PlayerRepo interface {
	GetByID(ctx context.Context, userID string) (*models.Player, error)
	Update(ctx context.Context, p *models.Player) error
	UpdateStats(ctx context.Context, userID string, delta models.PlayerDelta) error
	Create(ctx context.Context, p *models.Player) error
}

type playerRepo struct {
	client *supabase.Client
}

func NewPlayerRepo(client *supabase.Client) PlayerRepo {
	return &playerRepo{client: client}
}

func (r *playerRepo) GetByID(ctx context.Context, userID string) (*models.Player, error) {
	resp, err := r.client.Get(ctx, fmt.Sprintf("/rest/v1/players?user_id=eq.%s&select=*", url.QueryEscape(userID)))
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var players []models.Player
	if err := json.NewDecoder(resp.Body).Decode(&players); err != nil {
		return nil, err
	}
	if len(players) == 0 {
		return nil, fmt.Errorf("player not found")
	}
	return &players[0], nil
}

func (r *playerRepo) Update(ctx context.Context, p *models.Player) error {
	p.UpdatedAt = time.Now()
	body, _ := json.Marshal(map[string]any{
		"username":     p.Username,
		"money":        p.Money,
		"sanity":       p.Sanity,
		"gpa":          p.GPA,
		"electricity":  p.Electricity,
		"updated_at":   p.UpdatedAt,
	})

	resp, err := r.client.Patch(ctx, fmt.Sprintf("/rest/v1/players?user_id=eq.%s", url.QueryEscape(p.UserID)), body)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return nil
}

func (r *playerRepo) UpdateStats(ctx context.Context, userID string, delta models.PlayerDelta) error {
	updates := map[string]any{}
	if delta.Money != 0 {
		updates["money"] = gormExpr("money + ?", delta.Money)
	}
	if delta.Sanity != 0 {
		updates["sanity"] = gormExpr("GREATEST(0, LEAST(100, sanity + ?))", delta.Sanity)
	}
	if delta.GPA != 0 {
		updates["gpa"] = gormExpr("GREATEST(0, LEAST(4, gpa + ?))", delta.GPA)
	}
	if delta.Electricity != 0 {
		updates["electricity"] = gormExpr("GREATEST(0, electricity + ?)", delta.Electricity)
	}
	updates["updated_at"] = time.Now()

	body, _ := json.Marshal(updates)
	resp, err := r.client.Patch(ctx, fmt.Sprintf("/rest/v1/players?user_id=eq.%s", url.QueryEscape(userID)), body)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return nil
}

func (r *playerRepo) Create(ctx context.Context, p *models.Player) error {
	body, _ := json.Marshal(map[string]any{
		"user_id":      p.UserID,
		"username":     p.Username,
		"money":        p.Money,
		"sanity":       p.Sanity,
		"gpa":          p.GPA,
		"electricity":  p.Electricity,
		"created_at":   time.Now(),
		"updated_at":   time.Now(),
	})

	resp, err := r.client.Post(ctx, "/rest/v1/players", body)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return nil
}

// gormExpr creates a PostgREST-compatible expression
func gormExpr(expr string, args ...any) string {
	return fmt.Sprintf("(%s)", fmt.Sprintf(expr, args...))
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func max(a, b int) int {
	if a > b {
		return a
	}
	return b
}