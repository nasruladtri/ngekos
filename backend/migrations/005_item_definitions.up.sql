-- Migration 005: Item Definitions Table
-- Run after 004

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

CREATE TRIGGER update_items_updated_at
    BEFORE UPDATE ON item_definitions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS
ALTER TABLE item_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY items_public ON item_definitions
    FOR SELECT USING (is_active = TRUE);

-- Grant
GRANT SELECT ON item_definitions TO anon, authenticated;

-- Insert initial items
INSERT INTO item_definitions (item_id, name, name_short, description, category, rarity, width, height, base_value, electricity_cost, level, max_level, gacha_weight, shop_price, sell_price, sprite_path, stackable, stackable_on, effects, is_active) VALUES
('id_kardus', 'Kardus Bekas', 'Kardus', 'Bisa dijual ke pengepul, tapi bikin ruangan kotor', 'trash', 'trash', 1, 1, 10, 0, 1, 1, 1000, NULL, 5, 'kardus.png', FALSE, '{}', '{"sanityDrain": 0.1}', TRUE),
('id_botol', 'Botol Plastik', 'Botol', 'Botol bekas minuman, nilai jual kecil', 'trash', 'trash', 1, 1, 5, 0, 1, 1, 1000, NULL, 2, 'botol.png', FALSE, '{}', '{"sanityDrain": 0.1}', TRUE),
('id_tanaman', 'Tanaman Plastik', 'Tanaman', 'Tidak perlu disiram, hanya buat dekorasi', 'decor', 'common', 1, 1, 100, 0, 1, 3, 800, 5000, 2500, 'tanaman.png', TRUE, '{"furniture"}', '{"sanityRegen": 0.05}', TRUE),
('id_lampu', 'Lampu Meja', 'Lampu', 'Mencerahkan ruangan, butuh listrik', 'electronics', 'common', 1, 1, 200, 5, 1, 3, 800, 8000, 4000, 'lampu.png', TRUE, '{"furniture"}', '{"passiveIncome": 200}', TRUE),
('id_meja', 'Meja Belajar', 'Meja', 'Meja sederhana untuk belajar/kerja', 'furniture', 'common', 2, 1, 500, 0, 1, 5, 600, 15000, 7500, 'meja.png', FALSE, '{}', '{"sanityRegen": 0.1, "stackBase": true}', TRUE),
('id_kursi', 'Kursi Kayu', 'Kursi', 'Kursi kayu sederhana, nyaman dipakai', 'furniture', 'common', 1, 1, 300, 0, 1, 3, 600, 10000, 5000, 'kursi.png', FALSE, '{}', '{"sanityRegen": 0.05}', TRUE),
('id_kipas', 'Kipas Angin', 'Kipas', 'Mendinginkan ruangan, hemat listrik', 'appliance', 'rare', 1, 1, 1000, 10, 1, 3, 400, 35000, 17500, 'kipas.png', FALSE, '{}', '{"passiveIncome": 1000, "sanityRegen": 0.02}', TRUE),
('id_kulkas', 'Kulkas Mini', 'Kulkas', 'Menyimpan makanan/minuman, boros listrik', 'appliance', 'rare', 1, 2, 2000, 25, 1, 3, 300, 75000, 37500, 'kulkas.png', FALSE, '{}', '{"passiveIncome": 2000, "sanityRegen": 0.05}', TRUE),
('id_pc_kentang', 'PC Kentang', 'PC', 'Lama tapi masih bisa nge-game & nugas', 'electronics', 'rare', 2, 1, 3000, 15, 1, 5, 300, 100000, 50000, 'pc_kentang.png', TRUE, '{"furniture"}', '{"passiveIncome": 3000, "sanityDrain": 0.1}', TRUE),
('id_ranjang', 'Ranjang Springbed', 'Ranjang', 'Tidur nyenyak, regenerasi kewarasan maksimal', 'furniture', 'epic', 2, 2, 10000, 0, 1, 3, 200, 300000, 150000, 'ranjang.png', FALSE, '{}', '{"sanityRegen": 0.5, "sleepBonus": true}', TRUE),
('id_ac', 'AC Split', 'AC', 'Ruangan selalu dingin, tapi listrik melonjak', 'appliance', 'epic', 1, 2, 15000, 50, 1, 3, 150, 500000, 250000, 'ac.png', FALSE, '{}', '{"passiveIncome": 15000, "sanityRegen": 0.1}', TRUE),
('id_laptop', 'Laptop Gaming', 'Laptop', 'Portable, powerful, cocok nugas & main game', 'electronics', 'epic', 1, 1, 20000, 20, 1, 5, 100, 800000, 400000, 'laptop.png', TRUE, '{"furniture"}', '{"passiveIncome": 20000, "gpaBoost": 0.01}', TRUE),
('id_solar', 'Solar Panel', 'Solar', 'Menghasilkan listrik gratis dari matahari!', 'special', 'legendary', 2, 1, 50000, -30, 1, 3, 50, 2000000, 1000000, 'solar.png', FALSE, '{}', '{"passiveIncome": 50000, "electricityGen": 30}', TRUE),
('id_gen', 'Generator Listrik', 'Genset', 'Listrik tidak pernah mati lagi (butuh bahan bakar)', 'special', 'legendary', 1, 2, 100000, -100, 1, 3, 30, 5000000, 2500000, 'generator.png', FALSE, '{}', '{"passiveIncome": 100000, "electricityGen": 100}', TRUE),
('id_waifu', 'Bodi Pillow Waifu', 'Waifu', 'Pendamping tidur tercinta, harga tak ternilai', 'decor', 'legendary', 1, 1, 1000000, 0, 1, 1, 10, NULL, 0, 'waifu.png', TRUE, '{"furniture"}', '{"sanityRegen": 1.0, "happiness": true}', TRUE);