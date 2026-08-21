// SupabaseClient - Browser Supabase Client
import { createClient } from '@supabase/supabase-js';
import { EventBus, EVENTS } from './EventBus.js';

const SUPABASE_URL = 'https://your-project.supabase.co'; // Replace with actual
const SUPABASE_ANON_KEY = 'your-anon-key'; // Replace with actual

let supabase = null;
let session = null;

export function init(url, key) {
    supabase = createClient(url || SUPABASE_URL, key || SUPABASE_ANON_KEY, {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    });

    // Listen for auth changes
    supabase.auth.onAuthStateChange((event, sess) => {
        session = sess;
        EventBus.emit(event === 'SIGNED_IN' ? EVENTS.AUTH_SUCCESS : EVENTS.AUTH_LOGOUT, sess);
    });

    return supabase;
}

export function getClient() {
    if (!supabase) {
        throw new Error('SupabaseClient not initialized. Call init() first.');
    }
    return supabase;
}

export async function getSession() {
    const client = getClient();
    const { data: { session: sess } } = await client.auth.getSession();
    session = sess;
    return { session: sess };
}

export function getAccessToken() {
    return session?.access_token;
}

export async function signUp(email, password, username) {
    const client = getClient();
    const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { username } }
    });
    if (error) throw error;
    return data;
}

export async function signIn(email, password) {
    const client = getClient();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
}

export async function signOut() {
    const client = getClient();
    const { error } = await client.auth.signOut();
    if (error) throw error;
}

export async function savePlayerState(player) {
    const client = getClient();
    const { data: { user } } = await client.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    return client.from('players').upsert({
        id: user.id,
        username: player.username,
        money: player.money,
        gpa: player.gpa,
        updated_at: new Date().toISOString()
    });
}

export async function saveRoomState(room) {
    const client = getClient();
    const { data: { user } } = await client.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    return client.from('rooms').upsert({
        player_id: user.id,
        grid_data: room,
        updated_at: new Date().toISOString()
    });
}

// Realtime channels
export const channels = {};

export function subscribeToLeaderboard(type, callback) {
    const channelName = `leaderboard:${type}`;
    if (channels[channelName]) return channels[channelName];

    const client = getClient();
    const channel = client.channel(channelName)
        .on('broadcast', { event: 'update' }, callback)
        .subscribe();

    channels[channelName] = channel;
    return channel;
}

export function subscribeToRoomVisit(ownerId, callbacks) {
    const channelName = `room:visit:${ownerId}`;
    if (channels[channelName]) return channels[channelName];

    const client = getClient();
    const channel = client.channel(channelName)
        .on('presence', { event: 'sync' }, () => {
            if (callbacks.onPresenceSync) callbacks.onPresenceSync(channel.presenceState());
        })
        .on('broadcast', { event: 'visit_action' }, (payload) => {
            if (callbacks.onVisitAction) callbacks.onVisitAction(payload);
        })
        .subscribe();

    channels[channelName] = channel;
    return channel;
}

export function trackPresence(channelName, presenceData) {
    const channel = channels[channelName];
    if (channel) channel.track(presenceData);
}

export function broadcastVisitAction(channelName, action, data) {
    const channel = channels[channelName];
    if (channel) channel.send({ type: 'broadcast', event: 'visit_action', payload: { action, data } });
}