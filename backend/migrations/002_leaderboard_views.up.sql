-- Migration 002: Leaderboard Materialized Views
-- Run after 001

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

-- Room Value Leaderboard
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

-- Refresh function
CREATE OR REPLACE FUNCTION refresh_leaderboards()
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard_money;
    REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard_gpa;
    REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard_room_value;
END;
$$;

-- Grant execute to service role
GRANT EXECUTE ON FUNCTION refresh_leaderboards() TO service_role;