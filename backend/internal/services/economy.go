package services

import (
	"context"
	"math/rand"
	"sync"
	"time"

	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/repository"
)

const (
	BaseIncomeRate       = 0.01
	WorkIncomeMin        = 5000
	WorkIncomeMax        = 10000
	WorkSanityCost       = 5
	SanityDrainBase      = 0.5
	SanityDrainPerTrash  = 0.1
	ElectricityDrainBase = 10
)

type EconomyService struct {
	playerRepo    repository.PlayerRepo
	inventoryRepo repository.InventoryRepo
	itemDefs      map[string]ItemDef
	mu            sync.RWMutex
}

type ItemDef struct {
	BaseValue     int64
	Electricity   int
	Category      string
}

func NewEconomyService(playerRepo repository.PlayerRepo, inventoryRepo repository.InventoryRepo) *EconomyService {
	s := &EconomyService{
		playerRepo:    playerRepo,
		inventoryRepo: inventoryRepo,
		itemDefs:      make(map[string]ItemDef),
	}
	// Load item definitions from DB or config
	s.loadItemDefs()
	return s
}

func (s *EconomyService) loadItemDefs() {
	// In production, load from item_definitions table
	// For now, hardcode essential ones
	s.itemDefs = map[string]ItemDef{
		"id_kardus":     {BaseValue: 10, Electricity: 0, Category: "trash"},
		"id_botol":      {BaseValue: 5, Electricity: 0, Category: "trash"},
		"id_tanaman":    {BaseValue: 100, Electricity: 0, Category: "decor"},
		"id_lampu":      {BaseValue: 200, Electricity: 5, Category: "electronics"},
		"id_meja":       {BaseValue: 500, Electricity: 0, Category: "furniture"},
		"id_kursi":      {BaseValue: 300, Electricity: 0, Category: "furniture"},
		"id_kipas":      {BaseValue: 1000, Electricity: 10, Category: "appliance"},
		"id_kulkas":     {BaseValue: 2000, Electricity: 25, Category: "appliance"},
		"id_pc_kentang": {BaseValue: 3000, Electricity: 15, Category: "electronics"},
		"id_ranjang":    {BaseValue: 10000, Electricity: 0, Category: "furniture"},
		"id_ac":         {BaseValue: 15000, Electricity: 50, Category: "appliance"},
		"id_laptop":     {BaseValue: 20000, Electricity: 20, Category: "electronics"},
		"id_solar":      {BaseValue: 50000, Electricity: -30, Category: "special"},
		"id_gen":        {BaseValue: 100000, Electricity: -100, Category: "special"},
		"id_waifu":      {BaseValue: 1000000, Electricity: 0, Category: "decor"},
	}
}

func (s *EconomyService) ProcessTick(ctx context.Context, player *models.Player, room *models.Room) (*models.PlayerDelta, error) {
	delta := &models.PlayerDelta{}

	// Calculate passive income
	income := s.calculatePassiveIncome(room)
	hasElectricity := player.Electricity > 0

	if !hasElectricity {
		income = 0
	}

	delta.Money = int64(income)

	// Calculate drains
	sanityDrain := SanityDrainBase
	trashCount, electronicCount := s.countSpecialItems(room)
	sanityDrain += SanityDrainPerTrash * float64(trashCount)
	delta.Sanity = -int(sanityDrain)

	electricityDrain := ElectricityDrainBase
	if hasElectricity {
		// Add electricity cost from powered items
		for _, item := range room.GridData.PlacedItems {
			if def, ok := s.itemDefs[item.ID]; ok && def.Electricity > 0 {
				electricityDrain += def.Electricity
			}
		}
		delta.Electricity = -electricityDrain
	}

	// Apply sanity bounds
	newSanity := player.Sanity + delta.Sanity
	if newSanity < 0 {
		delta.Sanity = -player.Sanity
	}

	// Apply electricity bounds
	newElectricity := player.Electricity + delta.Electricity
	if newElectricity < 0 {
		delta.Electricity = -player.Electricity
	}

	return delta, nil
}

func (s *EconomyService) calculatePassiveIncome(room *models.Room) float64 {
	total := 0.0
	for _, item := range room.GridData.PlacedItems {
		if def, ok := s.itemDefs[item.ID]; ok {
			total += float64(def.BaseValue)
		}
	}
	return total * BaseIncomeRate
}

func (s *EconomyService) countSpecialItems(room *models.Room) (trash, electronic int) {
	for _, item := range room.GridData.PlacedItems {
		if def, ok := s.itemDefs[item.ID]; ok {
			if def.Category == "trash" {
				trash++
			}
			if def.Category == "electronics" {
				electronic++
			}
		}
	}
	return
}

func (s *EconomyService) ProcessWork(ctx context.Context, userID string) (*models.WorkResponse, error) {
	player, err := s.playerRepo.GetByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	if player.Sanity < WorkSanityCost {
		return nil, ErrNotEnoughSanity
	}

	// Calculate work income based on GPA
	baseGain := rand.Intn(WorkIncomeMax-WorkIncomeMin) + WorkIncomeMin
	multiplier := 1.0 + (player.GPA / 4.0)
	moneyGained := int64(float64(baseGain) * multiplier)

	delta := models.PlayerDelta{
		Money:  moneyGained,
		Sanity: -WorkSanityCost,
	}

	if err := s.playerRepo.UpdateStats(ctx, userID, delta); err != nil {
		return nil, err
	}

	return &models.WorkResponse{
		MoneyGained: moneyGained,
		SanityLost:  WorkSanityCost,
		NewMoney:    player.Money + moneyGained,
		NewSanity:   player.Sanity - WorkSanityCost,
	}, nil
}

var ErrNotEnoughSanity = fmt.Errorf("not enough sanity")