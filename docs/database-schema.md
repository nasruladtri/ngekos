# Ngekos.io - Database Schema

## Overview

Self-hosted Supabase (PostgreSQL 16) with Row Level Security (RLS) for multi-tenant data isolation. All tables reference `auth.users` via `user_id` / `player_id`.

## Extensions

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";
```

---

## Tables

### 1. players (Core Profile)

```sql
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

-- Indexes
CREATE INDEX idx_players_username ON players(username);
CREATE INDEX idx_players_money ON players(money DESC);
CREATE INDEX idx_players_gpa ON players(gpa DESC);
CREATE INDEX idx_players_last_active ON players(last_active_at DESC);

-- Updated at trigger
CREATE TRIGGER update_players_updated_at
    BEFORE UPDATE ON players
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### 2. rooms (Room Layout)

```sql
CREATE TABLE rooms (
    player_id UUID PRIMARY KEY REFERENCES players(user_id) ON DELETE CASCADE,
    grid_size INT NOT NULL DEFAULT 4 CHECK (grid_size BETWEEN 4 AND 10),
    grid_data JSONB NOT NULL DEFAULT '{"placedItems":[],"version":1}',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Grid data structure:
-- {
--   "placedItems": [
--     {"id": "id_pc_kentang", "x": 0, "y": 0, "rotation": 0},
--     {"id": "id_meja", "x": 2, "y": 1, "rotation": 1}
--   ],
--   "version": 1
-- }

-- Index
CREATE INDEX idx_rooms_updated ON rooms(updated_at DESC);

-- Trigger
CREATE TRIGGER update_rooms_updated_at
    BEFORE UPDATE ON rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### 3. inventory_items (Player Inventory)

```sql
CREATE TABLE inventory_items (
    id BIGSERIAL PRIMARY KEY,
    player_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    acquired_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (player_id, item_id)
);

-- Indexes
CREATE INDEX idx_inventory_player ON inventory_items(player_id);
CREATE INDEX idx_inventory_item ON inventory_items(item_id);
```

### 4. gacha_history (Audit Trail)

```sql
CREATE TABLE gacha_history (
    id BIGSERIAL PRIMARY KEY,
    player_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    rarity TEXT NOT NULL CHECK (rarity IN ('trash','common','rare','epic','legendary')),
    cost BIGINT NOT NULL CHECK (cost > 0),
    pity_count INT NOT NULL DEFAULT 0,
    rolled_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_gacha_player ON gacha_history(player_id);
CREATE INDEX idx_gacha_rolled ON gacha_history(rolled_at DESC);
CREATE INDEX idx_gacha_rarity ON gacha_history(rarity);
```

### 5. room_visits (Multiplayer Presence)

```sql
CREATE TABLE room_visits (
    id BIGSERIAL PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    visitor_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    action_log JSONB DEFAULT '[]',
    UNIQUE (owner_id, visitor_id, ended_at) WHERE ended_at IS NULL
);

-- Action log structure:
-- [
--   {"action": "emote", "data": {"emote": "wave"}, "timestamp": "2024-01-15T10:30:00Z"},
--   {"action": "chat", "data": {"message": "Nice room!"}, "timestamp": "2024-01-15T10:31:00Z"}
-- ]

-- Indexes
CREATE INDEX idx_visits_owner ON room_visits(owner_id);
CREATE INDEX idx_visits_visitor ON room_visits(visitor_id);
CREATE INDEX idx_visits_active ON room_visits(owner_id, visitor_id) WHERE ended_at IS NULL;
```

### 6. item_definitions (Server-side Item Catalog)

```sql
CREATE TABLE item_definitions (
    item_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    name_short TEXT,
    description TEXT,
    category TEXT NOT NULL CHECK (category IN ('electronics','furniture','decor','appliance','trash','special')),
    rarity TEXT NOT NULL CHECK (rarity IN ('trash','common','rare','epic','legendary')),
    width INT NOT NULL DEFAULT 1 CHECK (width BETWEEN 1 AND 4),
    height INT NOT NULL DEFAULT 1 CHECK (height BETWEEN 1 AND 4),
    base_value BIGINT NOT NULL DEFAULT 0,
    electricity_cost INT NOT NULL DEFAULT 0,
    level INT NOT NULL DEFAULT 1,
    max_level INT NOT NULL DEFAULT 5,
    gacha_weight INT NOT NULL DEFAULT 0,
    shop_price BIGINT,
    sell_price BIGINT,
    sprite_path TEXT,
    sprite_offset JSONB DEFAULT '{"x":0,"y":0}',
    stackable BOOLEAN DEFAULT FALSE,
    stackable_on TEXT[] DEFAULT '{}',
    effects JSONB DEFAULT '{}',
    unlock_condition JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger
CREATE TRIGGER update_items_updated_at
    BEFORE UPDATE ON item_definitions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### 7. daily_tasks (Future - Task System)

```sql
CREATE TABLE daily_tasks (
    id BIGSERIAL PRIMARY KEY,
    player_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    task_type TEXT NOT NULL,
    progress INT NOT NULL DEFAULT 0,
    target INT NOT NULL,
    completed BOOLEAN DEFAULT FALSE,
    claimed BOOLEAN DEFAULT FALSE,
    reward JSONB NOT NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    UNIQUE (player_id, task_type, date)
);

CREATE INDEX idx_daily_tasks_player_date ON daily_tasks(player_id, date);
```

### 8. achievements (Future - Achievement System)

```sql
CREATE TABLE achievements (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL,
    requirement JSONB NOT NULL,
    reward JSONB NOT NULL,
    is_hidden BOOLEAN DEFAULT FALSE
);

CREATE TABLE player_achievements (
    player_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL REFERENCES achievements(id),
    unlocked_at TIMESTAMPTZ DEFAULT NOW(),
    progress JSONB DEFAULT '{}',
    PRIMARY KEY (player_id, achievement_id)
);
```

---

## Materialized Views (Leaderboards)

```sql
-- Money Leaderboard
CREATE MATERIALIZED VIEW leaderboard_money AS
SELECT
    p.user_id,
    p.username,
    p.money,
    RANK() OVER (ORDER BY p.money DESC) as rank
FROM players p
WHERE p.money > 0;

CREATE UNIQUE INDEX idx_lb_money_uid ON leaderboard_money(user_id);

-- GPA Leaderboard
CREATE MATERIALIZED VIEW leaderboard_gpa AS
SELECT
    p.user_id,
    p.username,
    p.gpa,
    RANK() OVER (ORDER BY p.gpa DESC) as rank
FROM players p
WHERE p.gpa > 0;

CREATE UNIQUE INDEX idx_lb_gpa_uid ON leaderboard_gpa(user_id);

-- Room Value Leaderboard (Future)
CREATE MATERIALIZED VIEW leaderboard_room_value AS
SELECT
    p.user_id,
    p.username,
    COALESCE(SUM(i.base_value * i.level), 0) as total_value,
    RANK() OVER (ORDER BY COALESCE(SUM(i.base_value * i.level), 0) DESC) as rank
FROM players p
LEFT JOIN rooms r ON p.user_id = r.player_id
LEFT JOIN LATERAL jsonb_array_elements(r.grid_data->'placedItems') AS pi(item) ON TRUE
LEFT JOIN item_definitions i ON pi.item->>'id' = i.item_id
GROUP BY p.user_id, p.username;

CREATE UNIQUE INDEX idx_lb_room_uid ON leaderboard_room_value(user_id);
```

---

## Refresh Function (pg_cron or Application)

```sql
CREATE OR REPLACE FUNCTION refresh_leaderboards()
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard_money;
    REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard_gpa;
    REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard_room_value;
END;
$$;

-- Schedule via pg_cron (if available) or backend cron job
-- SELECT cron.schedule('refresh-leaderboards', '*/5 * * * *', 'SELECT refresh_leaderboards();');
```

---

## Row Level Security (RLS) Policies

```sql
-- Enable RLS on all tables
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE gacha_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_achievements ENABLE ROW LEVEL SECURITY;

-- Players: Own data only
CREATE POLICY players_own ON players
    FOR ALL USING (auth.uid() = user_id);

-- Rooms: Own room read/write, others read-only (for visits)
CREATE POLICY rooms_own ON rooms
    FOR ALL USING (auth.uid() = player_id);

CREATE POLICY rooms_visit ON rooms
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM room_visits rv
            WHERE rv.owner_id = rooms.player_id
            AND rv.visitor_id = auth.uid()
            AND rv.ended_at IS NULL
        )
    );

-- Inventory: Own only
CREATE POLICY inventory_own ON inventory_items
    FOR ALL USING (auth.uid() = player_id);

-- Gacha History: Own only
CREATE POLICY gacha_own ON gacha_history
    FOR ALL USING (auth.uid() = player_id);

-- Room Visits: Participants only
CREATE POLICY visits_participant ON room_visits
    FOR ALL USING (auth.uid() IN (owner_id, visitor_id));

-- Daily Tasks: Own only
CREATE POLICY tasks_own ON daily_tasks
    FOR ALL USING (auth.uid() = player_id);

-- Achievements: Own only
CREATE POLICY achievements_own ON player_achievements
    FOR ALL USING (auth.uid() = player_id);

-- Item Definitions: Public read
CREATE POLICY items_public ON item_definitions
    FOR SELECT USING (is_active = TRUE);
```

---

## Helper Functions

```sql
-- Updated at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Atomic gacha roll (backend uses this via RPC)
CREATE OR REPLACE FUNCTION roll_gacha(p_player_id UUID, p_cost BIGINT)
RETURNS TABLE (
    item_id TEXT,
    rarity TEXT,
    name TEXT,
    new_money BIGINT,
    new_inventory_count INT
) LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_item RECORD;
    v_weight_sum INT;
    v_rand NUMERIC;
    v_new_money BIGINT;
BEGIN
    -- Check money
    SELECT money INTO v_new_money FROM players WHERE user_id = p_player_id;
    IF v_new_money < p_cost THEN
        RAISE EXCEPTION 'Insufficient funds';
    END IF;

    -- Deduct money
    UPDATE players SET money = money - p_cost, updated_at = NOW() WHERE user_id = p_player_id
    RETURNING money INTO v_new_money;

    -- Weighted random selection
    SELECT SUM(gacha_weight) INTO v_weight_sum FROM item_definitions WHERE gacha_weight > 0 AND is_active;
    v_rand := random() * v_weight_sum;

    FOR v_item IN
        SELECT * FROM item_definitions
        WHERE gacha_weight > 0 AND is_active
        ORDER BY item_id
    LOOP
        v_rand := v_rand - v_item.gacha_weight;
        IF v_rand <= 0 THEN
            -- Add to inventory
            INSERT INTO inventory_items (player_id, item_id, quantity)
            VALUES (p_player_id, v_item.item_id, 1)
            ON CONFLICT (player_id, item_id) DO UPDATE SET quantity = inventory_items.quantity + 1
            RETURNING quantity INTO v_new_inventory_count;

            -- Log history
            INSERT INTO gacha_history (player_id, item_id, rarity, cost)
            VALUES (p_player_id, v_item.item_id, v_item.rarity, p_cost);

            RETURN QUERY SELECT v_item.item_id, v_item.rarity, v_item.name, v_new_money, v_new_inventory_count;
            RETURN;
        END IF;
    END LOOP;

    -- Fallback (should not happen)
    RAISE EXCEPTION 'Gacha pool empty';
END;
$$;

-- Place item with validation
CREATE OR REPLACE FUNCTION place_item(
    p_player_id UUID,
    p_item_id TEXT,
    p_x INT,
    p_y INT,
    p_rotation INT DEFAULT 0
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_item_def RECORD;
    v_grid_size INT;
    v_placed_items JSONB;
    v_collision BOOLEAN := FALSE;
    v_item_width INT;
    v_item_height INT;
BEGIN
    -- Get item definition
    SELECT * INTO v_item_def FROM item_definitions WHERE item_id = p_item_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Item not found'; END IF;

    -- Get room
    SELECT grid_size, grid_data->'placedItems' INTO v_grid_size, v_placed_items
    FROM rooms WHERE player_id = p_player_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Room not found'; END IF;

    -- Calculate dimensions with rotation
    IF p_rotation % 2 = 0 THEN
        v_item_width := v_item_def.width;
        v_item_height := v_item_def.height;
    ELSE
        v_item_width := v_item_def.height;
        v_item_height := v_item_def.width;
    END IF;

    -- Bounds check
    IF p_x < 0 OR p_y < 0 OR p_x + v_item_width > v_grid_size OR p_y + v_item_height > v_grid_size THEN
        RAISE EXCEPTION 'Item out of bounds';
    END IF;

    -- Collision check
    FOR v_existing IN SELECT * FROM jsonb_array_elements(v_placed_items) AS elem(item) LOOP
        DECLARE
            v_ex_def RECORD;
            v_ex_w INT; v_ex_h INT;
        BEGIN
            SELECT * INTO v_ex_def FROM item_definitions WHERE item_id = (v_existing.item->>'id');
            IF v_ex_def IS NULL THEN CONTINUE; END IF;

            IF (v_existing.item->>'rotation')::INT % 2 = 0 THEN
                v_ex_w := v_ex_def.width; v_ex_h := v_ex_def.height;
            ELSE
                v_ex_w := v_ex_def.height; v_ex_h := v_ex_def.width;
            END IF;

            IF p_x < (v_existing.item->>'x')::INT + v_ex_w
               AND p_x + v_item_width > (v_existing.item->>'x')::INT
               AND p_y < (v_existing.item->>'y')::INT + v_ex_h
               AND p_y + v_item_height > (v_existing.item->>'y')::INT THEN
                v_collision := TRUE;
                EXIT;
            END IF;
        END;
    END LOOP;

    IF v_collision THEN RAISE EXCEPTION 'Collision with existing item'; END IF;

    -- Remove from inventory
    UPDATE inventory_items
    SET quantity = quantity - 1
    WHERE player_id = p_player_id AND item_id = p_item_id AND quantity > 0;

    DELETE FROM inventory_items WHERE player_id = p_player_id AND item_id = p_item_id AND quantity = 0;

    -- Add to room
    UPDATE rooms
    SET grid_data = jsonb_set(
        grid_data,
        '{placedItems}',
        (grid_data->'placedItems') || jsonb_build_array(
            jsonb_build_object(
                'id', p_item_id,
                'x', p_x,
                'y', p_y,
                'rotation', p_rotation
            )
        ),
        '{version}',
        to_jsonb((grid_data->>'version')::INT + 1)
    ),
    updated_at = NOW()
    WHERE player_id = p_player_id;
END;
$$;
```

---

## Realtime Publications

```sql
-- Enable realtime for tables
ALTER PUBLICATION supabase_realtime ADD TABLE players;
ALTER PUBLICATION supabase_realtime ADD TABLE rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE room_visits;

-- For leaderboard broadcasts (custom events via Realtime API)
-- No table needed, backend uses POST /realtime/v1/api/broadcast
```

---

## Backup & Maintenance

```bash
# Daily backup (cron)
pg_dump -h localhost -U postgres -d postgres \
  --exclude-table-data='gacha_history' \
  --exclude-table-data='room_visits' \
  | gzip > /backups/ngekos_$(date +%F).sql.gz

# Full backup weekly
pg_dump -h localhost -U postgres -d postgres | gzip > /backups/ngekos_full_$(date +%F).sql.gz

# Vacuum analyze weekly
psql -h localhost -U postgres -d postgres -c "VACUUM ANALYZE;"
```

---

## Migration History

| Migration | Description |
|-----------|-------------|
| 001 | Initial schema (players, rooms, inventory, gacha_history) |
| 002 | Leaderboard materialized views |
| 003 | RLS policies |
| 004 | Room visits table |
| 005 | Item definitions table |
| 006 | Daily tasks & achievements (future) |