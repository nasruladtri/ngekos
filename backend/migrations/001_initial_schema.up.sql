-- Migration 001: Initial Schema
-- Run this first

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Players ───
CREATE TABLE players (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE NOT NULL CHECK (length(username) BETWEEN 3 AND 20),
    money BIGINT NOT NULL DEFAULT 100000 CHECK (money >= 0),
    sanity INT NOT NULL DEFAULT 100 CHECK (sanity BETWEEN 0 AND 100),
    gpa NUMERIC(3,2) NOT NULL DEFAULT 4.00 CHECK (gpa BETWEEN 0.00 AND 4.00),
    electricity BIGINT NOT NULL DEFAULT 10000 CHECK (electricity >= 0),
    last_active_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_players_username ON players(username);
CREATE INDEX idx_players_money ON players(money DESC);
CREATE INDEX idx_players_gpa ON players(gpa DESC);

-- ─── Rooms ───
CREATE TABLE rooms (
    player_id UUID PRIMARY KEY REFERENCES players(user_id) ON DELETE CASCADE,
    grid_size INT NOT NULL DEFAULT 4 CHECK (grid_size BETWEEN 4 AND 10),
    grid_data JSONB NOT NULL DEFAULT '{"placedItems":[],"version":1}',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_rooms_updated ON rooms(updated_at DESC);

-- ─── Inventory Items ───
CREATE TABLE inventory_items (
    id BIGSERIAL PRIMARY KEY,
    player_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    acquired_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (player_id, item_id)
);

CREATE INDEX idx_inventory_player ON inventory_items(player_id);
CREATE INDEX idx_inventory_item ON inventory_items(item_id);

-- ─── Gacha History ───
CREATE TABLE gacha_history (
    id BIGSERIAL PRIMARY KEY,
    player_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    rarity TEXT NOT NULL CHECK (rarity IN ('trash','common','rare','epic','legendary')),
    cost BIGINT NOT NULL CHECK (cost > 0),
    pity_count INT NOT NULL DEFAULT 0,
    rolled_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_gacha_player ON gacha_history(player_id);
CREATE INDEX idx_gacha_rolled ON gacha_history(rolled_at DESC);
CREATE INDEX idx_gacha_rarity ON gacha_history(rarity);

-- ─── Updated at trigger ───
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER update_players_updated_at
    BEFORE UPDATE ON players
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rooms_updated_at
    BEFORE UPDATE ON rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();