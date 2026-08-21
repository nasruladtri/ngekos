-- Supabase Initialization Script
-- Run this in Supabase SQL Editor after project creation

-- 1. Create custom types
CREATE TYPE item_category AS ENUM ('electronics','furniture','decor','appliance','trash','special');
CREATE TYPE item_rarity AS ENUM ('trash','common','rare','epic','legendary');

-- 2. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- 3. Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- 4. Set up auth configuration
-- These are handled via Supabase Dashboard or environment variables
-- GOTRUE_SITE_URL, GOTRUE_URI_ALLOW_LIST, etc.

-- 5. Create storage buckets (if using Supabase Storage)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('sprites', 'sprites', true);
-- INSERT INTO storage.buckets (id, name, public) VALUES ('audio', 'audio', true);

-- 6. Configure Realtime
-- Enable realtime for tables via: ALTER PUBLICATION supabase_realtime ADD TABLE table_name;