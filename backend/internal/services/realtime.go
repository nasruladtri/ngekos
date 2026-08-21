package services

import (
	"context"

	"github.com/nasruladtri/ngekos/backend/internal/platform/supabase"
)

type RealtimeService struct {
	supabase *supabase.Client
}

func NewRealtimeService(supabaseClient *supabase.Client) *RealtimeService {
	return &RealtimeService{supabase: supabaseClient}
}

func (s *RealtimeService) BroadcastLeaderboardMoney(ctx context.Context) error {
	return s.supabase.BroadcastRealtime(ctx, "leaderboard:money", "update", map[string]any{
		"type":      "refresh",
		"timestamp": time.Now().UnixMilli(),
	})
}

func (s *RealtimeService) BroadcastLeaderboardGPA(ctx context.Context) error {
	return s.supabase.BroadcastRealtime(ctx, "leaderboard:gpa", "update", map[string]any{
		"type":      "refresh",
		"timestamp": time.Now().UnixMilli(),
	})
}

func (s *RealtimeService) BroadcastRoomVisit(ctx context.Context, ownerID string, payload map[string]any) error {
	return s.supabase.BroadcastRealtime(ctx, fmt.Sprintf("room:visit:%s", ownerID), "visit_action", payload)
}

func (s *RealtimeService) BroadcastPlayerUpdate(ctx context.Context, userID string, payload map[string]any) error {
	return s.supabase.BroadcastRealtime(ctx, fmt.Sprintf("player:updates:%s", userID), "state_change", payload)
}