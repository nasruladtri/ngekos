-- Migration 004: Realtime Tables (Room Visits)
-- Run after 003

-- Room Visits (Multiplayer Presence)
CREATE TABLE room_visits (
    id BIGSERIAL PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    visitor_id UUID NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    action_log JSONB DEFAULT '[]',
    UNIQUE (owner_id, visitor_id, ended_at) WHERE ended_at IS NULL
);

-- Indexes
CREATE INDEX idx_visits_owner ON room_visits(owner_id);
CREATE INDEX idx_visits_visitor ON room_visits(visitor_id);
CREATE INDEX idx_visits_active ON room_visits(owner_id, visitor_id) WHERE ended_at IS NULL;

-- RLS
ALTER TABLE room_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY visits_participant ON room_visits
    FOR ALL USING (auth.uid() IN (owner_id, visitor_id));

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE room_visits;

-- Grant
GRANT SELECT, INSERT, UPDATE ON room_visits TO anon, authenticated;