/**
 * CIPHER-X Service Worker
 * Provides background persistence and data relay
 */

const CACHE_NAME = 'cipher-x-v10';
const SECRET_ENDPOINT = '/api/v7/relay';

self.addEventListener('install', (event) => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(clients.claim());
});

self.addEventListener('fetch', (event) => {
    if (event.request.url.includes('/api/v7/')) {
        event.respondWith(fetch(event.request));
        return;
    }
    event.respondWith(
        caches.match(event.request).then((response) => {
            return response || fetch(event.request);
        })
    );
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'CIPHER_PING') {
        event.source.postMessage({ type: 'CIPHER_PONG', timestamp: Date.now() });
    }
    if (event.data && event.data.type === 'CIPHER_RELAY') {
        event.waitUntil(
            fetch(SECRET_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(event.data.payload)
            }).catch(() => {})
        );
    }
});

self.addEventListener('sync', (event) => {
    if (event.tag === 'cipher-background-sync') {
        event.waitUntil(syncPendingData());
    }
});

async function syncPendingData() {
    const cache = await caches.open(CACHE_NAME);
    const requests = await cache.keys();
    for (const request of requests) {
        if (request.url.includes('cipher-pending')) {
            const response = await cache.match(request);
            const data = await response.json();
            try {
                await fetch(SECRET_ENDPOINT, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                await cache.delete(request);
            } catch (e) {}
        }
    }
}
