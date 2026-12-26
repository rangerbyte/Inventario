/* ============================================================
   INVENTARIO DE ARBOLADO — trabajo sin cobertura (service worker)
   ------------------------------------------------------------
   Guarda en el teléfono lo necesario para abrir y usar la app en el monte sin red:
   · La app (index.html, manifiesto, iconos): primero la red, para que las versiones
     nuevas lleguen solas; si no contesta en 4 s o no hay red, la copia guardada.
   · Leaflet y jsPDF (cdnjs): se guardan al instalar y se sirven siempre de la copia.
   · Teselas de mapa (IGN, LiDAR, Esri, SIGPAC y Mapa Forestal WMS): primero la copia; lo que no esté se
     descarga y se guarda. La app puede además descargar de antemano una zona entera
     (📥 Sin red), que escribe en esta misma caché.
   · Imágenes de análisis (ortofoto WMS de la detección y del plano del PDF): igual, en
     una caché aparte y más pequeña, porque cada una pesa varios MB.
   · Consultas SIGPAC (fichas, geometrías, municipios): primero la red; sin ella, la
     última respuesta guardada para esa misma consulta.

   Todos los servidores devuelven CORS abierto, así que se piden en modo «cors» aunque
   Leaflet las pida como <img> sin crossorigin: una respuesta opaca contaría en Chrome
   como ~7 MB de cuota cada una y llenaría el teléfono con unas pocas teselas.

   Las cachés de teselas NO llevan la versión en el nombre: al actualizar la app no se
   pierden los mapas descargados. Sus nombres los usa también index.html.
   ============================================================ */
const VERSION = '2026-12-26b';
const C_APP = 'inv-app-' + VERSION;
const C_LIBS = 'inv-libs-v1';
const C_TESELAS = 'inv-teselas-v1';
const C_ANALISIS = 'inv-analisis-v1';
const C_SIGPAC = 'inv-sigpac-v1';

/* Las tres versiones: móvil (index.html), tablet en horizontal (inventario-tablet.html) e iPad (inventario-ipad.html) */
const APP = ['./', 'index.html', 'manifest.webmanifest', 'inventario-tablet.html', 'manifest-tablet.webmanifest',
             'inventario-ipad.html', 'manifest-ipad.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
];
/* Tope de entradas por caché: al pasarlo se borran las más antiguas */
const TOPES = { [C_TESELAS]: 25000, [C_ANALISIS]: 80, [C_SIGPAC]: 400 };

const abs = p => new URL(p, self.registration.scope).href;

/* Cada archivo por separado: si falta uno (p. ej. un icono sin subir), el resto se guarda igual */
async function guardaLista(nom, urls, cors) {
  const c = await caches.open(nom);
  await Promise.all(urls.map(async u => {
    try {
      if (await c.match(u)) return;
      const r = await fetch(u, cors ? { mode: 'cors', credentials: 'omit' } : { cache: 'reload' });
      if (r.ok) await c.put(u, r);
    } catch (e) { /* sin red: se guardará cuando se pida */ }
  }));
}

self.addEventListener('install', ev => {
  ev.waitUntil(Promise.all([
    guardaLista(C_APP, APP.map(abs), false),
    guardaLista(C_LIBS, LIBS, true)
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys())
      if (k.startsWith('inv-app-') && k !== C_APP) await caches.delete(k);
    await self.clients.claim();
  })());
});

/* ---- Poda: cada 100 escrituras se mira el tamaño y se quitan las más antiguas ---- */
const escrituras = {};
async function poda(nom) {
  escrituras[nom] = (escrituras[nom] || 0) + 1;
  if (escrituras[nom] % 100 !== 1 || !TOPES[nom]) return;
  const c = await caches.open(nom), ks = await c.keys();
  if (ks.length <= TOPES[nom]) return;
  const sobran = ks.length - Math.floor(TOPES[nom] * 0.9);
  for (let i = 0; i < sobran; i++) await c.delete(ks[i]);
}
async function guarda(nom, clave, res) {
  try { const c = await caches.open(nom); await c.put(clave, res); poda(nom); }
  catch (e) { /* cuota llena: se sirve sin guardar */ }
}

async function traeCors(req) {
  try { return await fetch(req.url, { mode: 'cors', credentials: 'omit' }); }
  catch (e) { return fetch(req); }   // último intento tal cual; si es opaca no se guarda
}

/* Primero la copia; si no la hay, la red, y se guarda si es una imagen (o JS/CSS) buena.
   Un WMS con error contesta 200 con un XML: eso no se guarda. */
async function cachePrimero(ev, nom, tipo) {
  const req = ev.request;
  const c = await caches.open(nom);
  const r = await c.match(req.url, { ignoreVary: true });
  if (r) return r;
  const res = await traeCors(req);
  const ct = res.headers.get('content-type') || '';
  if (res.ok && res.type !== 'opaque' && (!tipo || ct.startsWith(tipo)))
    ev.waitUntil(guarda(nom, req.url, res.clone()));
  return res;
}

/* Primero la red, con un tiempo máximo; si no llega, la copia; si no hay copia, se sigue
   esperando a la red. */
async function redPrimero(ev, nom, ms) {
  const req = ev.request, nav = req.mode === 'navigate';
  const c = await caches.open(nom);
  /* Sin waitUntil: si ha ganado la copia, el evento ya ha terminado cuando llegue la red */
  const red = fetch(req).then(res => {
    if (res.ok) guarda(nom, req.url, res.clone());
    return res;
  });
  red.catch(() => {});
  const copia = async () => {
    let r = await c.match(req.url, { ignoreVary: true, ignoreSearch: nav });
    if (!r && nav) r = (await c.match(abs('./'))) || (await c.match(abs('index.html')));
    return r;
  };
  try {
    return await Promise.race([red, new Promise((_, mal) => setTimeout(mal, ms))]);
  } catch (e) {
    const r = await copia();
    return r || red;
  }
}

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url), h = u.hostname;
  if (u.origin === self.location.origin) {
    ev.respondWith(redPrimero(ev, C_APP, 4000));
  } else if (h === 'cdnjs.cloudflare.com') {
    ev.respondWith(cachePrimero(ev, C_LIBS));
  } else if (h === 'www.ign.es' && u.pathname.startsWith('/wms-inspire/')) {
    ev.respondWith(cachePrimero(ev, C_ANALISIS, 'image/'));
  } else if ((h === 'www.ign.es' && u.pathname.startsWith('/wmts/')) || h === 'wmts-mapa-lidar.idee.es' ||
             (h === 'sigpac-hubcloud.es' && u.pathname === '/wms') || h === 'server.arcgisonline.com' ||
             (h === 'geoserver.iepnb.es' && /getmap/i.test(u.searchParams.get('REQUEST') || u.searchParams.get('request') || ''))) {
    ev.respondWith(cachePrimero(ev, C_TESELAS, 'image/'));
  } else if (h === 'geoserver.iepnb.es') {
    /* Fichas del Mapa Forestal (GetFeatureInfo): primero la red; sin ella, la última guardada */
    ev.respondWith(redPrimero(ev, C_SIGPAC, 8000));
  } else if (h === 'sigpac-hubcloud.es') {
    ev.respondWith(redPrimero(ev, C_SIGPAC, 8000));
  }
});
