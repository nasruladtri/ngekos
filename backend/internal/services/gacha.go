package services

import (
	"context"
	"fmt"
	"math/rand"
	"sync"
	"time"

	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/platform/supabase"
	"github.com/nasruladtri/ngekos/backend/internal/repository"
)

const (
	GachaCost       = 25000
	CourierDelaySec = 3
	PityThreshold   = 50
	PityLegendary   = 200
)

type GachaService struct {
	playerRepo    repository.PlayerRepo
	inventoryRepo repository.InventoryRepo
	gachaRepo     repository.GachaRepo
	supabase      *supabase.Client
	itemDefs      map[string]ItemDef
	itemPool      []WeightedItem
	mu            sync.RWMutex
}

type ItemDef struct {
	Name         string
	Rarity       string
	BaseValue    int64
	Electricity  int
	Category     string
	GachaWeight  int
	ShopPrice    *int64
	SellPrice    *int64
}

type WeightedItem struct {
	ItemID   string
	Weight   int
	Rarity   string
}

func NewGachaService(playerRepo repository.PlayerRepo, inventoryRepo repository.InventoryRepo, gachaRepo repository.GachaRepo, supabaseClient *supabase.Client) *GachaService {
	s := &GachaService{
		playerRepo:    playerRepo,
		inventoryRepo: inventoryRepo,
		gachaRepo:     gachaRepo,
		supabase:      supabaseClient,
		itemDefs:      make(map[string]ItemDef),
	}
	s.loadItemDefs()
	s.buildPool()
	return s
}

func (s *GachaService) loadItemDefs() {
	s.itemDefs = map[string]ItemDef{
		"id_kardus":     {Name: "Kardus Bekas", Rarity: "trash", BaseValue: 10, GachaWeight: 1000},
		"id_botol":      {Name: "Botol Plastik", Rarity: "trash", BaseValue: 5, GachaWeight: 1000},
		"id_tanaman":    {Name: "Tanaman Plastik", Rarity: "common", BaseValue: 100, GachaWeight: 800},
		"id_lampu":      {Name: "Lampu Meja", Rarity: "common", BaseValue: 200, Electricity: 5, GachaWeight: 800},
		"id_meja":       {Name: "Meja Belajar", Rarity: "common", BaseValue: 500, GachaWeight: 600},
		"id_kursi":      {Name: "Kursi Kayu", Rarity: "common", BaseValue: 300, GachaWeight: 600},
		"id_kipas":      {Name: "Kipas Angin", Rarity: "rare", BaseValue: 1000, Electricity: 10, GachaWeight: 400},
		"id_kulkas":     {Name: "Kulkas Mini", Rarity: "rare", BaseValue: 2000, Electricity: 25, GachaWeight: 300},
		"id_pc_kentang": {Name: "PC Kentang", Rarity: "rare", BaseValue: 3000, Electricity: 15, GachaWeight: 300},
		"id_ranjang":    {Name: "Ranjang Springbed", Rarity: "epic", BaseValue: 10000, GachaWeight: 200},
		"id_ac":         {Name: "AC Split", Rarity: "epic", BaseValue: 15000, Electricity: 50, GachaWeight: 150},
		"id_laptop":     {Name: "Laptop Gaming", Rarity: "epic", BaseValue: 20000, Electricity: 20, GachaWeight: 100},
		"id_solar":      {Name: "Solar Panel", Rarity: "legendary", BaseValue: 50000, Electricity: -30, GachaWeight: 50},
		"id_gen":        {Name: "Generator Listrik", Rarity: "legendary", BaseValue: 100000, Electricity: -100, GachaWeight: 30},
		"id_waifu":      {Name: "Bodi Pillow Waifu", Rarity: "legendary", BaseValue: 1000000, GachaWeight: 10},
	}
}

func (s *GachaService) buildPool() {
	s.itemPool = nil
	for id, def := range s.itemDefs {
		if def.GachaWeight > 0 {
			s.itemPool = append(s.itemPool, WeightedItem{
				ItemID: id,
				Weight: def.GachaWeight,
				Rarity: def.Rarity,
			})
		}
	}
}

func (s *GachaService) RollGacha(ctx context.Context, userID string) (*models.GachaRollResponse, error) {
	player, err := s.playerRepo.GetByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	if player.Money < GachaCost {
		return nil, ErrNotEnoughMoney
	}

	// Get pity count
	pityCount, _ := s.gachaRepo.GetPityCount(ctx, userID)

	// Deduct money
	delta := models.PlayerDelta{Money: -GachaCost}
	if err := s.playerRepo.UpdateStats(ctx, userID, delta); err != nil {
		return nil, err
	}

	// Determine result with pity
	pityCount++
	item := s.rollWithPity(pityCount)

	// Reset pity on epic/legendary
	if item.Rarity == "epic" || item.Rarity == "legendary" {
		pityCount = 0
	}

	// Add to inventory after courier delay (simulate async)
	go func() {
		time.Sleep(CourierDelaySec * time.Second)
		s.inventoryRepo.Add(context.Background(), userID, item.ItemID, 1)
		s.gachaRepo.LogRoll(context.Background(), &models.GachaHistory{
			PlayerID:  userID,
			ItemID:    item.ItemID,
			Rarity:    item.Rarity,
			Cost:      GachaCost,
			PityCount: pityCount,
			RolledAt:  time.Now(),
		})
	}()

	// Broadcast leaderboard update
	s.broadcastLeaderboardUpdate(context.Background())

	def := s.itemDefs[item.ItemID]
	return &models.GachaRollResponse{
		ItemID:            item.ItemID,
		Rarity:            item.Rarity,
		Name:              def.Name,
		Description:       "", // Could load from item_defs
		BaseValue:         def.BaseValue,
		ElectricityCost:   def.Electricity,
		NewMoney:          player.Money - GachaCost,
		NewInventoryCount: 1,
	}, nil
}

func (s *GachaService) rollWithPity(pityCount int) WeightedItem {
	// Guaranteed legendary at pity 200
	if pityCount >= PityLegendary {
		return s.getGuaranteed("legendary")
	}
	// Guaranteed epic at pity 50
	if pityCount >= PityThreshold {
		return s.getGuaranteed("epic")
	}

	// Normal weighted roll
	totalWeight := 0
	for _, item := range s.itemPool {
		totalWeight += item.Weight
	}

	r := rand.Intn(totalWeight)
	for _, item := range s.itemPool {
		r -= item.Weight
		if r <= 0 {
			return item
		}
	}
	return s.itemPool[0]
}

func (s *GachaService) getGuaranteed(rarity string) WeightedItem {
	candidates := []WeightedItem{}
	for _, item := range s.itemPool {
		if item.Rarity == rarity {
			candidates = append(candidates, item)
		}
	}
	if len(candidates) == 0 {
		return s.itemPool[0]
	}
	return candidates[rand.Intn(len(candidates))]
}

func (s *GachaService) broadcastLeaderboardUpdate(ctx context.Context) {
	s.supabase.BroadcastRealtime(ctx, "leaderboard:money", "update", map[string]any{
		"type": "refresh",
	})
}

var ErrNotEnoughMoney = fmt.Errorf("not enough money")