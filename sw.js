/* Sound Sprout — Offline-First Service Worker */
const CACHE_NAME = "sound-sprout-v3";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./favicon.svg",
  "./css/styles.css",
  "./data/sounds.json",
  "./fonts/KGPrimaryPenmanship.ttf",
  "./js/app.js",
  "./js/audio.js",
  "./js/flowers.js",
  "./js/mastery.js",
  "./js/modes.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./audio/phonemes/ar.mp3",
  "./audio/phonemes/aw.mp3",
  "./audio/phonemes/b.mp3",
  "./audio/phonemes/ch.mp3",
  "./audio/phonemes/d.mp3",
  "./audio/phonemes/er.mp3",
  "./audio/phonemes/f.mp3",
  "./audio/phonemes/g.mp3",
  "./audio/phonemes/h.mp3",
  "./audio/phonemes/j.mp3",
  "./audio/phonemes/k.mp3",
  "./audio/phonemes/l.mp3",
  "./audio/phonemes/long_a.mp3",
  "./audio/phonemes/long_e.mp3",
  "./audio/phonemes/long_i.mp3",
  "./audio/phonemes/long_o.mp3",
  "./audio/phonemes/long_u.mp3",
  "./audio/phonemes/m.mp3",
  "./audio/phonemes/n.mp3",
  "./audio/phonemes/ng.mp3",
  "./audio/phonemes/oi.mp3",
  "./audio/phonemes/or.mp3",
  "./audio/phonemes/ou.mp3",
  "./audio/phonemes/p.mp3",
  "./audio/phonemes/qu.mp3",
  "./audio/phonemes/r.mp3",
  "./audio/phonemes/s.mp3",
  "./audio/phonemes/schwa.mp3",
  "./audio/phonemes/sh.mp3",
  "./audio/phonemes/short_a.mp3",
  "./audio/phonemes/short_e.mp3",
  "./audio/phonemes/short_i.mp3",
  "./audio/phonemes/short_o.mp3",
  "./audio/phonemes/short_u.mp3",
  "./audio/phonemes/t.mp3",
  "./audio/phonemes/th_unvoiced.mp3",
  "./audio/phonemes/th_voiced.mp3",
  "./audio/phonemes/v.mp3",
  "./audio/phonemes/w.mp3",
  "./audio/phonemes/y.mp3",
  "./audio/phonemes/z.mp3",
  "./audio/phonemes/zh.mp3"
];

/**
 * Slice a cached audio response to satisfy HTTP Range requests (required for
 * reliable offline HTML5 <audio> playback on Android Chrome).
 */
async function buildRangeResponse(request, cachedResponse) {
  const rangeHeader = request.headers.get("range");
  if (!rangeHeader) return cachedResponse;

  const arrayBuffer = await cachedResponse.arrayBuffer();
  const totalLength = arrayBuffer.byteLength;
  const match = /bytes=(\d*)-(\d*)/i.exec(rangeHeader);
  if (!match) return cachedResponse;

  let start = match[1] ? Number(match[1]) : 0;
  let end = match[2] ? Number(match[2]) : totalLength - 1;

  if (!match[1] && match[2]) {
    // Suffix byte-range request (bytes=-N)
    const suffix = Number(match[2]);
    start = Math.max(0, totalLength - suffix);
    end = totalLength - 1;
  }

  start = Math.max(0, Math.min(start, totalLength - 1));
  end = Math.max(start, Math.min(end, totalLength - 1));

  const sliced = arrayBuffer.slice(start, end + 1);
  const headers = new Headers(cachedResponse.headers);
  headers.set("Content-Range", `bytes ${start}-${end}/${totalLength}`);
  headers.set("Content-Length", String(sliced.byteLength));
  headers.set("Accept-Ranges", "bytes");

  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("sound-sprout-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Let missing prompt MP3s go directly to network so audio.js falls back cleanly to TTS.
  if (url.pathname.includes("/audio/prompts/")) {
    return;
  }

  // Cache-first for static binary assets (phoneme MP3s, icons, & fonts), with Range support for audio.
  const isAudioPhoneme = url.pathname.includes("/audio/phonemes/");
  const isStaticAsset =
    url.pathname.includes("/icons/") ||
    url.pathname.includes("/fonts/") ||
    url.pathname.endsWith("/favicon.svg");
  if (isAudioPhoneme || isStaticAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) {
          return isAudioPhoneme ? buildRangeResponse(request, cached) : cached;
        }
        const networkResponse = await fetch(request);
        if (networkResponse.ok && networkResponse.status === 200) {
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      })
    );
    return;
  }

  // Network-first with cache fallback for HTML, CSS, JS, JSON, and manifest.
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const networkResponse = await fetch(request);
        if (networkResponse.ok && networkResponse.status === 200) {
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === "navigate") {
          const fallback = await cache.match("./index.html");
          if (fallback) return fallback;
        }
        throw new Error("Offline and resource not cached");
      }
    })
  );
});
