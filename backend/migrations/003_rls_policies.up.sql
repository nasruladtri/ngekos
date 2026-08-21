-- Migration 003: Row Level Security Policies
-- Run after 002

-- Enable RLS
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE gacha_history ENABLE ROW LEVEL SECURITY;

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

-- Item Definitions: Public read
ALTER TABLE item_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY items_public ON item_definitions
    FOR SELECT USING (is_active = TRUE);

-- Grant permissions
GRANT SELECT ON players TO anon, authenticated;
GRANT SELECT ON rooms TO anon, authenticated;
GRANT SELECT ON inventory_items TO anon, authenticated;
GRANT SELECT ON gacha_history TO anon, authenticated;
GRANT SELECT ON item_definitions TO anon, authenticated;