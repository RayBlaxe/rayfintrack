// public/sw.js — PWA service worker for RayFin
//
// Cache-safety rules:
//  - Next.js HTML documents / RSC payloads are NEVER cached. After a deploy,
//    an old document referencing removed hashed chunks is what causes a blank
//    page or unstyled UI, so navigations are strictly network-first (with an
//    offline fallback page only when the network is actually down).
//  - Only immutable, content-hashed build assets (`/_next/static/*`) and local
//    static art (icons, logos, manifest) are cached, using stale-while-revalidate.
//  - Auth/API/Supabase requests are never intercepted.
const CACHE_VERSION = 'v3'
const STATIC_CACHE = `rayfin-static-${CACHE_VERSION}`
const PAGE_CACHE = `rayfin-pages-${CACHE_VERSION}`
const OFFLINE_URL = '/offline.html'
const MAX_STATIC_ENTRIES = 120

const PRECACHE_URLS = [
  OFFLINE_URL,
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/icon-maskable-512x512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('rayfin-') && key !== STATIC_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

function isCacheableStatic(url) {
  if (url.origin !== self.location.origin) return false
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/logos/') ||
    url.pathname === '/manifest.json'
  )
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  if (keys.length <= maxEntries) return
  await Promise.all(keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)))
}

async function handleStatic(request) {
  const cache = await caches.open(STATIC_CACHE)
  const cached = await cache.match(request)
  const network = fetch(request)
    .then((response) => {
      if (response && response.status === 200 && response.type === 'basic') {
        cache.put(request, response.clone()).then(() => trimCache(STATIC_CACHE, MAX_STATIC_ENTRIES))
      }
      return response
    })
    .catch(() => null)

  // Serve cached asset immediately when present, refresh in the background.
  if (cached) {
    network.catch(() => {})
    return cached
  }
  const fresh = await network
  if (fresh) return fresh
  return new Response('', { status: 504, statusText: 'Offline' })
}

async function handleNavigation(request) {
  try {
    // Bypass the HTTP cache so a new deploy is picked up immediately.
    const response = await fetch(request, { cache: 'no-store' })
    return response
  } catch (error) {
    const offline = await caches.match(OFFLINE_URL)
    if (offline) return offline
    return new Response(
      '<!doctype html><meta charset="utf-8"><title>Offline</title><body style="font-family:system-ui;padding:24px"><h1>Kamu sedang offline</h1><p>Buka koneksi internet lalu muat ulang halaman.</p></body>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    )
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (!url.protocol.startsWith('http')) return
  if (url.origin !== self.location.origin) return // Supabase, analytics, extensions...
  if (url.pathname.startsWith('/api/')) return
  if (url.pathname.startsWith('/_next/webpack-hmr')) return
  if (url.pathname.startsWith('/_next/data/')) return
  if (url.searchParams.has('_rsc')) return // Next.js RSC prefetch payload

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request))
    return
  }

  if (isCacheableStatic(url)) {
    event.respondWith(handleStatic(request))
  }
})
