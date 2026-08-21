// SaveSystem - Local + Remote sync with conflict resolution
import { state, saveLocal, queueRemoteSave, loadLocal } from '../core/GameState.js';
import { EventBus, EVENTS } from '../core/EventBus.js';
import { AuthClient } from '../core/AuthClient.js';

const REMOTE_SAVE_INTERVAL = 60000; // 60 seconds
let remoteSaveTimer = null;
let pendingRemoteSave = false;

export function init() {
    // Listen for local save requests
    EventBus.on(EVENTS.SAVE_LOCAL, () => saveLocal());

    // Listen for remote save requests
    EventBus.on(EVENTS.SAVE_REMOTE, () => {
        pendingRemoteSave = true;
    });

    // Periodic remote save
    remoteSaveTimer = setInterval(() => {
        if (pendingRemoteSave) {
            performRemoteSave();
        }
    }, REMOTE_SAVE_INTERVAL);

    // Save on page unload
    window.addEventListener('beforeunload', () => {
        saveLocal();
        if (pendingRemoteSave) {
            // Use sendBeacon for reliable unload save
            const token = localStorage.getItem('supabase.auth.token');
            if (token) {
                navigator.sendBeacon('/api/v1/me', JSON.stringify(state.player));
                navigator.sendBeacon('/api/v1/room', JSON.stringify(state.room));
            }
        }
    });

    // Handle online/offline
    window.addEventListener('online', () => {
        if (pendingRemoteSave) performRemoteSave();
    });
}

async function performRemoteSave() {
    try {
        // Save player
        await AuthClient.apiPatch('/me', state.player);

        // Save room
        await AuthClient.apiPut('/room', state.room);

        pendingRemoteSave = false;
        EventBus.emit(EVENTS.TOAST_INFO, { message: '☁️ Disinkronkan ke cloud' });
    } catch (e) {
        console.warn('Remote save failed:', e);
        // Keep pending for retry
    }
}

export function forceRemoteSave() {
    pendingRemoteSave = true;
    performRemoteSave();
}

export function destroy() {
    if (remoteSaveTimer) clearInterval(remoteSaveTimer);
}