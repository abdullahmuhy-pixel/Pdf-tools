// ─────────────────────────────────────────────────────────────────────────────
// ⚠️  BUMP `BUILD` BEFORE EVERY `git push`
//     One value change here forces every visitor's browser to detect the new
//     SW, install it, nuke the old cache, and pull fresh assets — guaranteed.
//     Format: YYYYMMDD-N  (increment N if you push more than once per day)
// ─────────────────────────────────────────────────────────────────────────────
const BUILD = '20261201-8';
const CACHE  = `pdf-tools-${BUILD}`;

// CDN libs to pre-cache (HTML files are intentionally NOT here — always fetched fresh)
const PRECACHE = [
  'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5.0.4/dist/tesseract.min.js',
  'https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js',
  'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js',
  'https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.min.js',
];

// ── Install ───────────────────────────────────────────────────────────────────
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.all(
        PRECACHE.map(url =>
          cache.add(url).catch(() => console.warn('SW: failed to cache', url))
        )
      )
    )
  );
});

// ── Activate ──────────────────────────────────────────────────────────────────
// Delete every cache that doesn't match the current BUILD, then claim all tabs.
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

// ── Fetch ─────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', e => {
  const { request } = e;
  const url = new URL(request.url);

  // 1. Never intercept sw.js itself, non-GET requests, or live data/AI calls
  //    (Bookkeeping talks to Supabase and AI services — those must never be cached).
  if (url.pathname.endsWith('sw.js')) return;
  if (request.method !== 'GET') return;
  if (/(^|\.)supabase\.co$|(^|\.)anthropic\.com$|(^|\.)google\.com$|(^|\.)paystack\.co$|googlesyndication\.com$|doubleclick\.net$|googleadservices\.com$|gstatic\.com$/.test(url.hostname)) return;

  // Plans and payments script: network-first so price or plan changes apply at once, with an offline copy
  if (url.pathname.endsWith('/penwise.js')) {
    e.respondWith(fetch(request, { cache: 'no-store' })
      .then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put('./penwise.js', c)); } return r; })
      .catch(() => caches.match('./penwise.js')));
    return;
  }

  // 2. HTML / navigation → NETWORK-FIRST, never cached
  //    index.html is a redirect; PDFTools.html is the app — both always fresh.
  if (
    request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/PDFTools.html') ||
    url.pathname.endsWith('/books.html')
  ) {
    // Bookkeeping page: same network-first rule, with its own offline copy.
    const page = url.pathname.endsWith('/books.html') ? './books.html' : './PDFTools.html';
    // Network-first so updates show immediately, but keep a copy for offline use.
    e.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(response => {
          if (response.ok && (url.pathname.endsWith('/PDFTools.html') || url.pathname.endsWith('/books.html'))) {
            const copy = response.clone();
            caches.open(CACHE).then(c => c.put(page, copy));
          }
          return response;
        })
        .catch(() => caches.match(page, { ignoreSearch: true }))
    );
    return;
  }

  // 3. Everything else → cache-first, background-update
  e.respondWith(
    caches.match(request).then(cached => {
      const networkFetch = fetch(request)
        .then(response => {
          if (response.ok && request.method === 'GET') {
            caches.open(CACHE).then(c => c.put(request, response.clone()));
          }
          return response;
        })
        .catch(() => null);
      return cached || networkFetch;
    })
  );
});
