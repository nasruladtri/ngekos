// Game Constants - All formulas and balance values
export const GAME_CONSTANTS = {
    // Economy
    BASE_INCOME_RATE: 0.01,           // 1% of item value per tick
    WORK_INCOME_MIN: 5000,
    WORK_INCOME_MAX: 10000,
    WORK_SANITY_COST: 5,
    WORK_COOLDOWN_MS: 30000,

    // Drains (per 1s tick)
    SANITY_DRAIN_BASE: 0.5,
    SANITY_DRAIN_PER_TRASH: 0.1,
    SANITY_DRAIN_PER_ELECTRONIC: 0.05,
    ELECTRICITY_DRAIN_PER_TICK: 10,

    // Gacha
    GACHA_COST: 25000,
    COURIER_DELAY_MS: 3000,
    PITY_THRESHOLD: 50,               // Guaranteed epic
    PITY_LEGENDARY: 200,              // Guaranteed legendary

    // Grid
    DEFAULT_GRID_SIZE: 4,
    MAX_GRID_SIZE: 10,
    CELL_SIZE_PX: 64,

    // Stacking
    STACKABLE_TYPES: ['decoration', 'small_electronic'],
    MAX_STACK_HEIGHT: 3,

    // Realtime
    LEADERBOARD_REFRESH_MS: 30000,
    PRESENCE_HEARTBEAT_MS: 5000,

    // Save
    LOCAL_SAVE_DEBOUNCE_MS: 500,
    REMOTE_SAVE_INTERVAL_MS: 60000,
};

// Rarity configuration
export const RARITY_CONFIG = {
    trash: { color: '#95a5a6', weight: 1000, label: 'Sampah' },
    common: { color: '#ecf0f1', weight: 800, label: 'Biasa' },
    rare: { color: '#3498db', weight: 400, label: 'Langka' },
    epic: { color: '#9b59b6', weight: 200, label: 'Epik' },
    legendary: { color: '#f39c12', weight: 100, label: 'Legendaris' },
};

// Item categories
export const ITEM_CATEGORIES = {
    electronics: { label: 'Elektronik', color: '#3498db' },
    furniture: { label: 'Furnitur', color: '#8e44ad' },
    decor: { label: 'Dekorasi', color: '#e67e22' },
    appliance: { label: 'Peralatan', color: '#2ecc71' },
    trash: { label: 'Sampah', color: '#95a5a6' },
    special: { label: 'Khusus', color: '#e74c3c' },
};