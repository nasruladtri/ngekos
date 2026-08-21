package models

import "time"

// Player represents a game player
type Player struct {
	UserID       string    `json:"user_id"`
	Username     string    `json:"username"`
	Money        int64     `json:"money"`
	Sanity       int       `json:"sanity"`
	GPA          float64   `json:"gpa"`
	Electricity  int64     `json:"electricity"`
	LastActiveAt time.Time `json:"last_active_at"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

// PlayerDelta represents changes to player stats
type PlayerDelta struct {
	Money       int64   `json:"money,omitempty"`
	Sanity      int     `json:"sanity,omitempty"`
	GPA         float64 `json:"gpa,omitempty"`
	Electricity int64   `json:"electricity,omitempty"`
}

// Room represents a player's room layout
type Room struct {
	PlayerID  string     `json:"player_id"`
	GridSize  int        `json:"grid_size"`
	GridData  GridData   `json:"grid_data"`
	UpdatedAt time.Time  `json:"updated_at"`
}

// GridData represents the room grid layout
type GridData struct {
	PlacedItems []PlacedItem `json:"placedItems"`
	Version     int          `json:"version"`
}

// PlacedItem represents an item placed in the room
type PlacedItem struct {
	ID       string `json:"id"`
	X        int    `json:"x"`
	Y        int    `json:"y"`
	Rotation int    `json:"rotation"`
}

// InventoryItem represents an item in player's inventory
type InventoryItem struct {
	ID          int64     `json:"id"`
	PlayerID    string    `json:"player_id"`
	ItemID      string    `json:"item_id"`
	Quantity    int       `json:"quantity"`
	AcquiredAt  time.Time `json:"acquired_at"`
}

// ItemDefinition represents an item from the catalog
type ItemDefinition struct {
	ItemID       string         `json:"item_id"`
	Name         string         `json:"name"`
	NameShort    string         `json:"name_short"`
	Description  string         `json:"description"`
	Category     string         `json:"category"`
	Rarity       string         `json:"rarity"`
	Width        int            `json:"width"`
	Height       int            `json:"height"`
	BaseValue    int64          `json:"base_value"`
	Electricity  int            `json:"electricity_cost"`
	Level        int            `json:"level"`
	MaxLevel     int            `json:"max_level"`
	GachaWeight  int            `json:"gacha_weight"`
	ShopPrice    *int64         `json:"shop_price,omitempty"`
	SellPrice    *int64         `json:"sell_price,omitempty"`
	SpritePath   string         `json:"sprite_path"`
	SpriteOffset map[string]int `json:"sprite_offset"`
	Stackable    bool           `json:"stackable"`
	StackableOn  []string       `json:"stackable_on"`
	Effects      map[string]any `json:"effects"`
	UnlockCond   map[string]any `json:"unlock_condition,omitempty"`
	IsActive     bool           `json:"is_active"`
	CreatedAt    time.Time      `json:"created_at"`
	UpdatedAt    time.Time      `json:"updated_at"`
}

// GachaHistory represents a gacha roll record
type GachaHistory struct {
	ID        int64     `json:"id"`
	PlayerID  string    `json:"player_id"`
	ItemID    string    `json:"item_id"`
	Rarity    string    `json:"rarity"`
	Cost      int64     `json:"cost"`
	PityCount int       `json:"pity_count"`
	RolledAt  time.Time `json:"rolled_at"`
}

// RoomVisit represents a multiplayer room visit
type RoomVisit struct {
	ID         int64           `json:"id"`
	OwnerID    string          `json:"owner_id"`
	VisitorID  string          `json:"visitor_id"`
	StartedAt  time.Time       `json:"started_at"`
	EndedAt    *time.Time      `json:"ended_at,omitempty"`
	ActionLog  []VisitAction   `json:"action_log"`
}

// VisitAction represents an action during a room visit
type VisitAction struct {
	Action   string         `json:"action"`
	Data     map[string]any `json:"data"`
	Timestamp time.Time     `json:"timestamp"`
}

// LeaderboardEntry represents a leaderboard entry
type LeaderboardEntry struct {
	Rank      int     `json:"rank"`
	UserID    string  `json:"user_id"`
	Username  string  `json:"username"`
	Value     float64 `json:"value"` // money or GPA
}

// API Request/Response DTOs
type WorkResponse struct {
	MoneyGained  int64 `json:"money_gained"`
	SanityLost   int   `json:"sanity_lost"`
	NewMoney     int64 `json:"new_money"`
	NewSanity    int   `json:"new_sanity"`
}

type GachaRollResponse struct {
	ItemID            string `json:"item_id"`
	Rarity            string `json:"rarity"`
	Name              string `json:"name"`
	Description       string `json:"description"`
	BaseValue         int64  `json:"base_value"`
	ElectricityCost   int    `json:"electricity_cost"`
	NewMoney          int64  `json:"new_money"`
	NewInventoryCount int    `json:"new_inventory_count"`
}

type PlaceItemRequest struct {
	ItemID   string `json:"item_id" binding:"required"`
	X        int    `json:"x" binding:"required,min=0"`
	Y        int    `json:"y" binding:"required,min=0"`
	Rotation int    `json:"rotation,omitempty"`
}

type VisitRequest struct {
	OwnerID string `json:"owner_id" binding:"required,uuid"`
}

type ErrorResponse struct {
	Error   string `json:"error"`
	Code    string `json:"code"`
	Message string `json:"message,omitempty"`
}