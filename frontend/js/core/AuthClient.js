// AuthClient - Auth wrapper with API calls
import { EventBus, EVENTS } from './EventBus.js';
import { getClient, getAccessToken } from './SupabaseClient.js';

const API_BASE = '/api/v1'; // Proxied via Nginx

let currentSession = null;

export function setSession(session) {
    currentSession = session;
}

export async function getSession() {
    return currentSession;
}

async function fetchWithAuth(path, options = {}) {
    const token = getAccessToken();
    if (!token) throw new Error('Not authenticated');

    const res = await fetch(API_BASE + path, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            ...options.headers
        }
    });

    if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Request failed' }));
        throw new Error(err.error || `HTTP ${res.status}`);
    }

    return res.json();
}

export async function apiGet(path) {
    return fetchWithAuth(path, { method: 'GET' });
}

export async function apiPost(path, body) {
    return fetchWithAuth(path, { method: 'POST', body: JSON.stringify(body) });
}

export async function apiPatch(path, body) {
    return fetchWithAuth(path, { method: 'PATCH', body: JSON.stringify(body) });
}

export async function apiPut(path, body) {
    return fetchWithAuth(path, { method: 'PUT', body: JSON.stringify(body) });
}

export async function apiDelete(path) {
    return fetchWithAuth(path, { method: 'DELETE' });
}

// Convenience methods
export const PlayerAPI = {
    getMe: () => apiGet('/me'),
    updateMe: (data) => apiPatch('/me', data),
    work: () => apiPost('/me/work'),
    gacha: () => apiPost('/me/gacha'),
    getHistory: (page = 1, limit = 20) => apiGet(`/me/gacha/history?page=${page}&limit=${limit}`),
    getInventory: () => apiGet('/me/inventory')
};

export const RoomAPI = {
    getRoom: (ownerId) => apiGet(ownerId ? `/room?owner_id=${ownerId}` : '/room'),
    saveRoom: (data) => apiPut('/room', data),
    patchRoom: (data) => apiPatch('/room', data),
    placeItem: (itemId, x, y, rotation = 0) => apiPost('/room/items', { item_id: itemId, x, y, rotation }),
    removeItem: (itemId) => apiDelete(`/room/items/${itemId}`),
    startVisit: (ownerId) => apiPost('/room/visit', { owner_id: ownerId }),
    endVisit: (visitId) => apiDelete(`/room/visit/${visitId}`)
};

export const LeaderboardAPI = {
    getMoney: (page = 1, limit = 20) => apiGet(`/leaderboard/money?page=${page}&limit=${limit}`),
    getGPA: (page = 1, limit = 20) => apiGet(`/leaderboard/gpa?page=${page}&limit=${limit}`)
};

export function onAuthStateChange(callback) {
    return EventBus.on(EVENTS.AUTH_SUCCESS, callback);
}