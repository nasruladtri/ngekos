// Ngekos.io - Entry Point
import { EventBus } from '/js/core/EventBus.js';
import { state, subscribe, loadLocal, saveLocal } from '/js/core/GameState.js';
import { MainLoop } from '/js/core/MainLoop.js';
import { SupabaseClient } from '/js/core/SupabaseClient.js';
import { AuthClient } from '/js/core/AuthClient.js';
import { UIManager } from '/js/render/UIManager.js';
import { CanvasEngine } from '/js/render/CanvasEngine.js';
import { EconomySystem } from '/js/systems/EconomySystem.js';
import { GachaSystem } from '/js/systems/GachaSystem.js';
import { GridSystem } from '/js/systems/GridSystem.js';
import { RealtimeSystem } from '/js/systems/RealtimeSystem.js';
import { SaveSystem } from '/js/systems/SaveSystem.js';
import { InputSystem } from '/js/systems/InputSystem.js';

// Global error handler
window.addEventListener('error', (e) => {
    console.error('Global error:', e.error);
    EventBus.emit('toast:error', { message: 'Terjadi kesalahan: ' + e.message });
});

window.addEventListener('unhandledrejection', (e) => {
    console.error('Unhandled rejection:', e.reason);
    EventBus.emit('toast:error', { message: 'Error: ' + e.reason });
});

// Initialize game
async function init() {
    // 1. Load local state
    loadLocal();

    // 2. Init Supabase client
    SupabaseClient.init();

    // 3. Check auth state
    const { session } = await SupabaseClient.getSession();
    if (session) {
        AuthClient.setSession(session);
        await syncFromServer();
    } else {
        UIManager.showAuthModal();
    }

    // 4. Init UI
    UIManager.init();

    // 5. Init Canvas
    const canvas = document.getElementById('game-canvas');
    CanvasEngine.init(canvas);
    GridSystem.init(canvas);

    // 6. Init Systems
    EconomySystem.init();
    GachaSystem.init();
    RealtimeSystem.init();
    SaveSystem.init();
    InputSystem.init();

    // 7. Start main loop
    MainLoop.start();

    // 8. Subscribe to state changes
    subscribe((dirty) => {
        UIManager.update(dirty);
        CanvasEngine.render(state, GridSystem.getDragState());
    });

    // 9. Setup auth listeners
    AuthClient.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN') {
            UIManager.hideAuthModal();
            syncFromServer();
        } else if (event === 'SIGNED_OUT') {
            UIManager.showAuthModal();
        }
    });

    console.log('Ngekos.io initialized');
}

async function syncFromServer() {
    try {
        const data = await AuthClient.apiGet('/me');
        if (data) {
            Object.assign(state.player, data.player);
            state.inventory = data.inventory || [];
            state.room = data.room || { gridSize: 4, placedItems: [] };
            EventBus.emit('state:synced', state);
        }
    } catch (e) {
        console.warn('Server sync failed, using local:', e);
    }
}

// Start when DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// Export for debugging
window.Ngekos = {
    state,
    EventBus,
    UIManager,
    CanvasEngine
};