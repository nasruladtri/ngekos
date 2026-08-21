// EconomySystem - Money, Sanity, GPA, Electricity
import { state, markDirty } from '../core/GameState.js';
import { EventBus, EVENTS } from '../core/EventBus.js';
import { ITEM_DB } from '../config/item_db.js';
import { GAME_CONSTANTS } from '../config/constants.js';

let trashCountCache = 0;
let electronicCountCache = 0;

export function init() {
    EventBus.on(EVENTS.TICK, onTick);
}

function onTick() {
    // Calculate item values
    let totalItemValue = 0;
    trashCountCache = 0;
    electronicCountCache = 0;

    for (const item of state.room.placedItems) {
        const def = ITEM_DB[item.id];
        if (!def) continue;

        const value = (def.baseValue || 0) * (def.level || 1);
        totalItemValue += value;

        if (def.category === 'trash') trashCountCache++;
        if (def.category === 'electronics') electronicCountCache++;
    }

    // Passive income
    const hasElectricity = state.player.electricity > 0;
    const powerModifier = hasElectricity ? 1 : 0;
    const passiveIncome = Math.floor(totalItemValue * GAME_CONSTANTS.BASE_INCOME_RATE * powerModifier);

    // Drains
    const sanityDrain = GAME_CONSTANTS.SANITY_DRAIN_BASE +
        GAME_CONSTANTS.SANITY_DRAIN_PER_TRASH * trashCountCache;

    const electricityDrain = hasElectricity ? GAME_CONSTANTS.ELECTRICITY_DRAIN_PER_TICK : 0;

    // Apply changes
    const oldMoney = state.player.money;
    const oldSanity = state.player.sanity;
    const oldElectricity = state.player.electricity;

    state.player.money += passiveIncome;
    state.player.sanity = Math.max(0, state.player.sanity - sanityDrain);
    state.player.electricity = Math.max(0, state.player.electricity - electricityDrain);

    // Check blackout
    const wasPowered = oldElectricity > 0;
    const nowPowered = state.player.electricity > 0;
    if (wasPowered && !nowPowered) {
        EventBus.emit(EVENTS.BLACKOUT);
        EventBus.emit(EVENTS.TOAST_ERROR, { message: '⚡ LISTRIK MATI! Pendapatan pasif berhenti.' });
    }

    // Emit changes
    if (state.player.money !== oldMoney ||
        state.player.sanity !== oldSanity ||
        state.player.electricity !== oldElectricity) {
        markDirty('player');
        EventBus.emit(EVENTS.ECONOMY_CHANGE, state.player);
    }
}

export function work() {
    if (state.player.sanity < GAME_CONSTANTS.WORK_SANITY_COST) {
        EventBus.emit(EVENTS.TOAST_ERROR, { message: 'Kewarasan tidak cukup untuk kerja!' });
        return false;
    }

    const baseGain = Math.floor(Math.random() *
        (GAME_CONSTANTS.WORK_INCOME_MAX - GAME_CONSTANTS.WORK_INCOME_MIN) +
        GAME_CONSTANTS.WORK_INCOME_MIN);

    const gpaMultiplier = 1 + (state.player.gpa / 4.0);
    const moneyGained = Math.floor(baseGain * gpaMultiplier);

    state.player.money += moneyGained;
    state.player.sanity = Math.max(0, state.player.sanity - GAME_CONSTANTS.WORK_SANITY_COST);

    markDirty('player');
    EventBus.emit(EVENTS.ECONOMY_CHANGE, state.player);
    EventBus.emit(EVENTS.TOAST_SUCCESS, { message: `💼 Kerja selesai! +${formatMoney(moneyGained)}` });

    return true;
}

export function addMoney(amount) {
    state.player.money += amount;
    markDirty('player');
    EventBus.emit(EVENTS.ECONOMY_CHANGE, state.player);
}

export function addSanity(amount) {
    state.player.sanity = Math.min(100, state.player.sanity + amount);
    markDirty('player');
    EventBus.emit(EVENTS.ECONOMY_CHANGE, state.player);
}

export function addElectricity(amount) {
    state.player.electricity += amount;
    markDirty('player');
    EventBus.emit(EVENTS.ECONOMY_CHANGE, state.player);
}

export function getPassiveIncomeRate() {
    let total = 0;
    for (const item of state.room.placedItems) {
        const def = ITEM_DB[item.id];
        if (def) total += (def.baseValue || 0) * (def.level || 1);
    }
    return total * GAME_CONSTANTS.BASE_INCOME_RATE;
}

function formatMoney(n) {
    return n.toLocaleString('id-ID');
}