// GachaSystem - Weighted RNG + Courier
import { state, markDirty } from '../core/GameState.js';
import { EventBus, EVENTS } from '../core/EventBus.js';
import { ITEM_DB } from '../config/item_db.js';
import { GAME_CONSTANTS } from '../config/constants.js';

let gachaPool = [];
let pityCounter = 0;

export function init() {
    buildPool();
    // Load pity from localStorage
    pityCounter = parseInt(localStorage.getItem('ngekos_pity') || '0', 10);
}

function buildPool() {
    gachaPool = Object.entries(ITEM_DB)
        .filter(([_, def]) => def.gachaWeight && def.gachaWeight > 0)
        .map(([id, def]) => ({ id, weight: def.gachaWeight, rarity: def.rarity }));
}

function weightedRandom() {
    const totalWeight = gachaPool.reduce((sum, p) => sum + p.weight, 0);
    let r = Math.random() * totalWeight;

    for (const p of gachaPool) {
        r -= p.weight;
        if (r <= 0) return p;
    }
    return gachaPool[0];
}

export function rollGacha() {
    const cost = GAME_CONSTANTS.GACHA_COST;

    if (state.player.money < cost) {
        EventBus.emit(EVENTS.TOAST_ERROR, { message: `Uang tidak cukup! Butuh ${formatMoney(cost)}` });
        return false;
    }

    // Deduct money immediately
    state.player.money -= cost;
    markDirty('player');
    EventBus.emit(EVENTS.ECONOMY_CHANGE, state.player);

    // Determine result with pity
    pityCounter++;
    localStorage.setItem('ngekos_pity', pityCounter.toString());

    let result;
    if (pityCounter >= GAME_CONSTANTS.PITY_LEGENDARY) {
        result = getGuaranteed('legendary');
        pityCounter = 0;
    } else if (pityCounter >= GAME_CONSTANTS.PITY_THRESHOLD) {
        result = getGuaranteed('epic');
        // Don't reset pity for epic, continue to legendary
    } else {
        result = weightedRandom();
        if (result.rarity === 'epic' || result.rarity === 'legendary') {
            pityCounter = 0;
            localStorage.setItem('ngekos_pity', '0');
        }
    }

    // Courier delay
    EventBus.emit(EVENTS.TOAST_INFO, { message: '🚚 Kurir sedang mengantar barang...' });

    setTimeout(() => {
        const itemId = result.id;
        state.inventory.push(itemId);
        markDirty('inventory');

        const itemDef = ITEM_DB[itemId];
        EventBus.emit(EVENTS.GACHA_RESULT, {
            itemId,
            rarity: result.rarity,
            name: itemDef?.name || itemId
        });

        EventBus.emit(EVENTS.TOAST_SUCCESS, {
            message: `🎁 ${itemDef?.name || itemId} (${result.rarity}) tiba!`
        });
    }, GAME_CONSTANTS.COURIER_DELAY_MS);

    return true;
}

function getGuaranteed(rarity) {
    const candidates = gachaPool.filter(p => p.rarity === rarity);
    if (candidates.length === 0) return weightedRandom();
    return candidates[Math.floor(Math.random() * candidates.length)];
}

function formatMoney(n) {
    return n.toLocaleString('id-ID');
}