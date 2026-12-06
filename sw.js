// Offline support: keeps a copy of the app on the device.
const CACHE = 'money-planner-v1.28.0';
const WIDGET_CACHE = 'money-planner-widget'; // small "left to spend" summary written by the app for the Windows widget
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'widgets/left-to-spend.json', 'widgets/left-to-spend-data.json'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== WIDGET_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Network first so updates arrive; fall back to the saved copy when offline.
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});

/* ---------- Windows 11 Widgets Board (Microsoft Edge PWA widgets) ----------
   Only Edge on Windows 11 uses these events; other browsers ignore them. */
async function widgetData() {
  try { const c = await caches.open(WIDGET_CACHE); const r = await c.match('widget-data.json'); if (r) return await r.text(); } catch (e) {}
  const r = await fetch('widgets/left-to-spend-data.json').catch(() => caches.match('widgets/left-to-spend-data.json'));
  return r ? r.text() : '{}';
}
async function renderWidget(widget) {
  if (!self.widgets || !widget) return;
  const tplRes = await fetch(widget.definition.msAcTemplate).catch(() => caches.match(widget.definition.msAcTemplate));
  if (!tplRes) return;
  await self.widgets.updateByTag(widget.definition.tag, { template: await tplRes.text(), data: await widgetData() });
}
async function renderAll() {
  if (!self.widgets) return;
  const w = await self.widgets.getByTag('left-to-spend');
  if (w) await renderWidget(w);
}
self.addEventListener('widgetinstall', (e) => e.waitUntil(renderWidget(e.widget)));
self.addEventListener('widgetresume', (e) => e.waitUntil(renderWidget(e.widget)));
self.addEventListener('widgetclick', (e) => { if (e.action === 'refresh') e.waitUntil(renderWidget(e.widget)); });
self.addEventListener('periodicsync', (e) => { if (e.tag === 'left-to-spend') e.waitUntil(renderAll()); });
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'widget-refresh') e.waitUntil ? e.waitUntil(renderAll()) : renderAll(); });
