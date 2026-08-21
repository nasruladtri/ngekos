// EventBus - Typed Pub/Sub
export const EventBus = {
    events: new Map(),

    on(event, handler) {
        if (!this.events.has(event)) {
            this.events.set(event, new Set());
        }
        this.events.get(event).add(handler);
        return () => this.off(event, handler);
    },

    off(event, handler) {
        const handlers = this.events.get(event);
        if (handlers) {
            handlers.delete(handler);
        }
    },

    emit(event, data) {
        const handlers = this.events.get(event);
        if (handlers) {
            handlers.forEach(h => {
                try {
                    h(data);
                } catch (e) {
                    console.error(`EventBus error in ${event}:`, e);
                }
            });
        }
    },

    once(event, handler) {
        const wrapper = (data) => {
            this.off(event, wrapper);
            handler(data);
        };
        return this.on(event, wrapper);
    }
};

// Event name constants (for typo prevention)
export const EVENTS = {
    TICK: 'tick',
    RENDER: 'render',
    ECONOMY_CHANGE: 'economy:change',
    ITEM_PLACED: 'item:placed',
    ITEM_REMOVED: 'item:removed',
    GACHA_RESULT: 'gacha:result',
    GAINED_MONEY: 'money:gained',
    LOST_SANITY: 'sanity:lost',
    BLACKOUT: 'blackout',
    SAVE_LOCAL: 'save:local',
    SAVE_REMOTE: 'save:remote',
    STATE_SYNCED: 'state:synced',
    AUTH_SUCCESS: 'auth:success',
    AUTH_LOGOUT: 'auth:logout',
    LEADERBOARD_MONEY: 'leaderboard:money',
    LEADERBOARD_GPA: 'leaderboard:gpa',
    ROOM_VISITORS: 'room:visitors',
    ROOM_VISIT_ACTION: 'room:visit_action',
    TOAST: 'toast:show',
    TOAST_SUCCESS: 'toast:success',
    TOAST_ERROR: 'toast:error',
    TOAST_INFO: 'toast:info',
    MODAL_OPEN: 'modal:open',
    MODAL_CLOSE: 'modal:close',
    TAB_CHANGE: 'tab:change'
};