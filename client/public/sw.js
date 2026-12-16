// The production build replaces this marker with every emitted static asset.
const BUILD = "__EMERGENCY_BUILD__"
const ASSETS = /*__EMERGENCY_ASSETS__*/ []
const CACHE_NAME = `stylesync-emergency-${BUILD}`
const SHELL = "/index.html"
self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME)
        await cache.addAll([SHELL, ...ASSETS].map(url => new Request(url, { cache: "reload" })))
        await self.skipWaiting()
    })())
})
self.addEventListener("activate", event => {
    // Keep previous build assets for tabs still running the previous release.
    event.waitUntil(self.clients.claim())
})
self.addEventListener("message", event => {
    if (event.data !== "EMERGENCY_CACHE_STATUS") return
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME)
        const entries = await Promise.all([SHELL, ...ASSETS].map(url => cache.match(url)))
        event.ports[0]?.postMessage({ ready: ASSETS.length > 0 && entries.every(Boolean) })
    })())
})
self.addEventListener("fetch", event => {
    const request = event.request
    const url = new URL(request.url)
    if (request.method !== "GET" || url.origin !== self.location.origin) return
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/")) return
    if (request.mode === "navigate") {
        // Serve the matching build shell, not a newer HTML with uncached chunks.
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME)
            return await cache.match(SHELL) || fetch(request)
        })())
    } else if (ASSETS.includes(url.pathname)) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME)
            return await cache.match(url.pathname) || fetch(request)
        })())
    } else if (url.pathname.startsWith("/assets/")) {
        event.respondWith((async () => await caches.match(request) || fetch(request))())
    }
})
