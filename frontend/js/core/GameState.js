// GameState - Single Source of Truth
import { EventBus } from './EventBus.js';

export const state = {
    player: {
        username: '',
        money: 100000,
        sanity: 100,
        gpa: 4.0,
        electricity: 10000
    },
    inventory: [],
    room: {
        gridSize: 4,
        placedItems: []
    },
    meta: {
        lastSave: 0,
        version: 1
    }
};

const subscribers = new Set();
const dirtyFlags = { player: false, inventory: false, room: false, meta: false };
let saveDebounceTimer = null;

export function subscribe(fn) {
    subscribers.add(fn);
    return () => subscribers.delete(fn);
}

export function markDirty(key) {
    if (dirtyFlags.hasOwnProperty(key)) {
        dirtyFlags[key] = true;
        notify();
    }
}

function notify() {
    const dirty = { ...dirtyFlags };
    subscribers.forEach(fn => fn(state, dirty));
}

export function saveLocal() {
    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => {
        try {
            localStorage.setItem('ngekos_state', JSON.stringify(state));
            state.meta.lastSave = Date.now();
            Object.keys(dirtyFlags).forEach(k => dirtyFlags[k] = false);
            EventBus.emit('save:local', state);
        } catch (e) {
            console.error('LocalStorage save failed:', e);
            EventBus.emit('toast:error', { message: 'Gagal menyimpan lokal' });
        }
    }, 500);
}

export function loadLocal() {
    try {
        const saved = localStorage.getItem('ngekos_state');
        if (saved) {
            const parsed = JSON.parse(saved);
            // Merge with defaults (for new fields)
            Object.assign(state.player, parsed.player);
            state.inventory = parsed.inventory || [];
            state.room = parsed.room || { gridSize: 4, placedItems: [] };
            state.meta = parsed.meta || { lastSave: 0, version: 1 };
            EventBus.emit('state:loaded', state);
        }
    } catch (e) {
        console.error('LocalStorage load failed:', e);
        // Keep defaults
    }
}

export function queueRemoteSave() {
    EventBus.emit('save:remote', state);
}

export function getDirtyFlags() {
    return { ...dirtyFlags };
}

export function clearDirtyFlags() {
    Object.keys(dirtyFlags).forEach(k => dirtyFlags[k] = false);
}