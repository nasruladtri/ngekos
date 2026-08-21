// RealtimeSystem - Supabase Realtime subscriptions
import { EventBus, EVENTS } from '../core/EventBus.js';
import { state } from '../core/GameState.js';
import {
    subscribeToLeaderboard,
    subscribeToRoomVisit,
    trackPresence,
    broadcastVisitAction
} from '../core/SupabaseClient.js';

let leaderboardChannels = {};

export function init() {
    // Subscribe to leaderboards
    leaderboardChannels.money = subscribeToLeaderboard('money', (payload) => {
        EventBus.emit(EVENTS.LEADERBOARD_MONEY, payload);
    });

    leaderboardChannels.gpa = subscribeToLeaderboard('gpa', (payload) => {
        EventBus.emit(EVENTS.LEADERBOARD_GPA, payload);
    });
}

export function joinRoomVisit(ownerId) {
    const channelName = `room:visit:${ownerId}`;

    subscribeToRoomVisit(ownerId, {
        onPresenceSync: (presenceState) => {
            EventBus.emit(EVENTS.ROOM_VISITORS, presenceState);
        },
        onVisitAction: (payload) => {
            EventBus.emit(EVENTS.ROOM_VISIT_ACTION, payload);
        }
    });

    // Track our presence
    trackPresence(channelName, {
        user_id: state.player.username,
        online: true,
        joined_at: Date.now()
    });
}

export function leaveRoomVisit(ownerId) {
    // Presence auto-cleanup on disconnect
}

export function sendVisitAction(action, data) {
    // Broadcast to current room visit channel
    // Implementation depends on current visit state
}

export function cleanup() {
    Object.values(leaderboardChannels).forEach(ch => ch?.unsubscribe());
    leaderboardChannels = {};
}