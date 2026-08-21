// Service Worker - Offline Support
const CACHE_NAME = 'ngekos-v1';
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/css/variables.css',
    '/css/reset.css',
    '/css/layout.css',
    '/css/components/buttons.css',
    '/css/components/cards.css',
    '/css/components/modals.css',
    '/css/components/toasts.css',
    '/css/components/tabs.css',
    '/css/components/stat-bars.css',
    '/css/components/bottom-nav.css',
    '/css/screens/header.css',
    '/css/screens/room-canvas.css',
    '/css/screens/inventory-panel.css',
    '/css/screens/shop-panel.css',
    '/css/screens/leaderboard.css',
    '/js/app.js',
    '/js/core/EventBus.js',
    '/js/core/GameState.js',
    '/js/core/MainLoop.js',
    '/js/core/SupabaseClient.js',
    '/js/core/AuthClient.js',
    '/js/render/UIManager.js',
    '/js/render/CanvasEngine.js',
    '/js/systems/EconomySystem.js',
    '/js/systems/GachaSystem.js',
    '/js/systems/GridSystem.js',
    '/js/systems/RealtimeSystem.js',
    '/js/systems/SaveSystem.js',
    '/js/systems/InputSystem.js',
    '/js/config/constants.js',
    '/js/config/item_db.js'
];

// Install - cache static assets
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(STATIC_ASSETS))
            .then(() => self.skipWaiting())
    );
});

// Activate - clean old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames
                    .filter((name) => name !== CACHE_NAME)
                    .map((name) => caches.delete(name))
            );
        }).then(() => self.clients.claim())
    );
});

// Fetch - network first for API, cache first for static
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Skip non-GET requests
    if (request.method !== 'GET') return;

    // Skip cross-origin (Supabase, CDN)
    if (url.origin !== location.origin) return;

    // API requests - network first
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(networkFirst(request));
        return;
    }

    // Static assets - cache first
    event.respondWith(cacheFirst(request));
});

// Cache first strategy
async function cacheFirst(request) {
    const cached = await caches.match(request);
    if (cached) return cached;

    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        // Return offline page for navigation requests
        if (request.mode === 'navigate') {
            return caches.match('/index.html');
        }
        throw error;
    }
}

// Network first strategy
async function networkFirst(request) {
    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;

        // Return offline response
        return new Response(JSON.stringify({
            error: 'Offline',
            message: 'Tidak ada koneksi internet'
        }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Background sync for failed saves
self.addEventListener('sync', (event) => {
    if (event.tag === 'save-game') {
        event.waitUntil(syncPendingSaves());
    }
});

async function syncPendingSaves() {
    // Implementation would read from IndexedDB and retry failed requests
    console.log('Background sync: save-game');
}

// Push notifications (future)
self.addEventListener('push', (event) => {
    if (!event.data) return;

    const data = event.data.json();
    const options = {
        body: data.body,
        icon: '/icon-192.png',
        badge: '/icon-72.png',
        vibrate: [200, 100, 200],
        data: { url: data.url || '/' },
        actions: [
            { action: 'open', title: 'Buka' },
            { action: 'close', title: 'Tutup' }
        ]
    };

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    if (event.action === 'open' || !event.action) {
        event.waitUntil(
            clients.matchAll({ type: 'window' }).then((clientList) => {
                for (const client of clientList) {
                    if (client.url === event.notification.data.url && 'focus' in client) {
                        return client.focus();
                    }
                }
                return clients.openWindow(event.notification.data.url);
            })
        );
    }
});