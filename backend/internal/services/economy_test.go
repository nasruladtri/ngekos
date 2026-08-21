package services

import (
	"context"
	"testing"

	"github.com/nasruladtri/ngekos/backend/internal/models"
	"github.com/nasruladtri/ngekos/backend/internal/repository"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

// MockPlayerRepo is a mock implementation of PlayerRepo
type MockPlayerRepo struct {
	mock.Mock
}

func (m *MockPlayerRepo) GetByID(ctx context.Context, userID string) (*models.Player, error) {
	args := m.Called(ctx, userID)
	return args.Get(0).(*models.Player), args.Error(1)
}

func (m *MockPlayerRepo) Update(ctx context.Context, p *models.Player) error {
	args := m.Called(ctx, p)
	return args.Error(0)
}

func (m *MockPlayerRepo) UpdateStats(ctx context.Context, userID string, delta models.PlayerDelta) error {
	args := m.Called(ctx, userID, delta)
	return args.Error(0)
}

func (m *MockPlayerRepo) Create(ctx context.Context, p *models.Player) error {
	args := m.Called(ctx, p)
	return args.Error(0)
}

func (m *MockPlayerRepo) PlayerRepo() repository.PlayerRepo {
	return m
}

// MockInventoryRepo is a mock implementation of InventoryRepo
type MockInventoryRepo struct {
	mock.Mock
}

func (m *MockInventoryRepo) GetByPlayerID(ctx context.Context, playerID string) ([]models.InventoryItem, error) {
	args := m.Called(ctx, playerID)
	return args.Get(0).([]models.InventoryItem), args.Error(1)
}

func (m *MockInventoryRepo) Add(ctx context.Context, playerID, itemID string, quantity int) error {
	args := m.Called(ctx, playerID, itemID, quantity)
	return args.Error(0)
}

func (m *MockInventoryRepo) Remove(ctx context.Context, playerID, itemID string, quantity int) error {
	args := m.Called(ctx, playerID, itemID, quantity)
	return args.Error(0)
}

func (m *MockInventoryRepo) GetQuantity(ctx context.Context, playerID, itemID string) (int, error) {
	args := m.Called(ctx, playerID, itemID)
	return args.Get(0).(int), args.Error(1)
}

func (m *MockInventoryRepo) InventoryRepo() repository.InventoryRepo {
	return m
}

func TestEconomyService_ProcessWork(t *testing.T) {
	mockPlayerRepo := new(MockPlayerRepo)
	mockInventoryRepo := new(MockInventoryRepo)

	player := &models.Player{
		UserID:      "test-user",
		Username:    "test",
		Money:       100000,
		Sanity:      100,
		GPA:         4.0,
		Electricity: 10000,
	}

	mockPlayerRepo.On("GetByID", mock.Anything, "test-user").Return(player, nil)
	mockPlayerRepo.On("UpdateStats", mock.Anything, "test-user", mock.Anything).Return(nil).Run(func(args mock.Arguments) {
		delta := args.Get(2).(models.PlayerDelta)
		player.Money += delta.Money
		player.Sanity += delta.Sanity
	})

	svc := &EconomyService{
		playerRepo:    mockPlayerRepo,
		inventoryRepo: mockInventoryRepo,
	}

	result, err := svc.ProcessWork(context.Background(), "test-user")

	assert.NoError(t, err)
	assert.NotNil(t, result)
	assert.Greater(t, result.MoneyGained, 0)
	assert.Equal(t, 5, result.SanityLost)

	mockPlayerRepo.AssertExpectations(t)
}

func TestEconomyService_ProcessWork_InsufficientSanity(t *testing.T) {
	mockPlayerRepo := new(MockPlayerRepo)
	mockInventoryRepo := new(MockInventoryRepo)

	player := &models.Player{
		UserID:      "test-user",
		Username:    "test",
		Money:       100000,
		Sanity:      3, // Less than WorkSanityCost (5)
		GPA:         4.0,
		Electricity: 10000,
	}

	mockPlayerRepo.On("GetByID", mock.Anything, "test-user").Return(player, nil)

	svc := &EconomyService{
		playerRepo:    mockPlayerRepo,
		inventoryRepo: mockInventoryRepo,
	}

	result, err := svc.ProcessWork(context.Background(), "test-user")

	assert.Error(t, err)
	assert.Nil(t, result)
	assert.Equal(t, ErrNotEnoughSanity, err)

	mockPlayerRepo.AssertExpectations(t)
}

func TestEconomyService_calculatePassiveIncome(t *testing.T) {
	svc := &EconomyService{
		itemDefs: map[string]ItemDef{
			"item1": {BaseValue: 1000, Category: "electronics"},
			"item2": {BaseValue: 500, Category: "furniture"},
			"item3": {BaseValue: 200, Category: "trash"},
		},
	}

	room := &models.Room{
		GridData: models.GridData{
			PlacedItems: []models.PlacedItem{
				{ID: "item1"},
				{ID: "item2"},
			},
		},
	}

	income := svc.calculatePassiveIncome(room)
	// (1000 + 500) * 0.01 = 15
	assert.Equal(t, 15.0, income)
}

func TestEconomyService_calculateSanityDrain(t *testing.T) {
	svc := &EconomyService{
		itemDefs: map[string]ItemDef{
			"trash1":   {Category: "trash"},
			"electro1": {Category: "electronics"},
			"normal1":  {Category: "furniture"},
		},
	}

	room := &models.Room{
		GridData: models.GridData{
			PlacedItems: []models.PlacedItem{
				{ID: "trash1"},
				{ID: "trash1"},   // 2 trash
				{ID: "electro1"}, // 1 electronic
			},
		},
	}

	trash, electronic := svc.countSpecialItems(room)
	assert.Equal(t, 2, trash)
	assert.Equal(t, 1, electronic)
}