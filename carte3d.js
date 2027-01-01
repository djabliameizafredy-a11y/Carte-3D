/* Carte3D : carte du monde en 3D à intégrer (licence MIT). Nécessite MapLibre GL JS 5. */
window.Carte3D = { create(options = {}) {
let night = false, life = null;
// Ce qui est affiché ; modifiable avec carte.setShow(nom, vrai ou faux)
const show = options.show = Object.assign({ trafic: true, pietons: true, arbres: true, ambiance: true, meteo: true, leger: false }, options.show);
const map = new maplibregl.Map({
  container: options.container || 'map',
  style: options.style || 'https://tiles.openfreemap.org/styles/liberty',
  center: options.center || [1.2123, 6.1319],
  zoom: options.zoom ?? 16, pitch: options.pitch ?? 62, bearing: options.bearing ?? -30, maxPitch: 80,
  pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
  canvasContextAttributes: { antialias: true }
});
map.on('error', e => console.warn('Carte3D :', e.error && e.error.message));

// Fenêtres dessinées sur une couleur de mur
function facade(wall, tower) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = wall; g.fillRect(0, 0, 64, 64);
  if (tower) {
    for (let j = 0; j < 4; j++) {
      const shine = g.createLinearGradient(0, 0, 64, 0);
      shine.addColorStop(0, night ? '#101a2c' : '#5d8fb8'); shine.addColorStop(0.5, night ? '#1c2b45' : '#b5dcf2'); shine.addColorStop(1, night ? '#101a2c' : '#5d8fb8');
      g.fillStyle = shine; g.fillRect(0, j * 16 + 3, 64, 12);
      for (let i = 0; i < 8; i++) {
        if (night && (i * 3 + j * 5) % 7 < 3) { g.fillStyle = '#ffd27a'; g.fillRect(i * 8 + 1, j * 16 + 4, 6, 10); }
        g.fillStyle = wall; g.fillRect(i * 8, j * 16 + 3, 1, 12);
      }
    }
    return g.getImageData(0, 0, 64, 64);
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const lit = night && (i * 7 + j * 5) % 9 < 4;
    g.fillStyle = lit ? '#ffd27a' : night ? '#141b29' : mood === 'tableau' ? '#1c222c' : '#4a6a85';
    g.fillRect(i * 16 + 4, j * 16 + 4, 8, 9);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(i * 16 + 3, j * 16 + 13, 10, 1);
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(i * 16, j * 16 + 15, 16, 1); g.fillRect(i * 16 + 8, j * 16 + 4, 1, 9);
  }
  return g.getImageData(0, 0, 64, 64);
}

const height = ['coalesce', ['get', 'render_height'], 6];
const base = ['coalesce', ['get', 'render_min_height'], 0];
const classes = [
  { id: 'a', min: 0,  max: 6,    day: '#e9a178', night: '#6d4a45' },
  { id: 'b', min: 6,  max: 10,   day: '#f1d18a', night: '#6b5c48' },
  { id: 'c', min: 10, max: 25,   day: '#6fc2b4', night: '#2f5f66' },
  { id: 'd', min: 25, max: 60,   day: '#7fa8e0', night: '#3c4f7d' },
  { id: 'e', min: 60, max: 9999, day: '#c58ad6', night: '#5c3d6e' }
];

// Couleur réelle, assombrie d'une part donnée
const realColor = shade => ['interpolate', ['linear'], ['literal', shade], 0, ['to-color', ['get', 'colour'], '#c9b9a6'], 1, ['to-color', '#0d1017']];
map.on('style.load', () => {
  map.setProjection({ type: 'globe' });
  const original = map.getStyle().layers.find(l => l.type === 'fill-extrusion');
  if (!original) return console.warn('Carte3D : calque des bâtiments introuvable.');
  map.setLayoutProperty(original.id, 'visibility', 'none');
  const painted = { type: 'fill-extrusion', source: original.source, 'source-layer': original['source-layer'], minzoom: 14,
    filter: ['all', ['has', 'colour'], ['!=', ['get', 'hide_3d'], true]] };
  map.addLayer({ ...painted, id: 'peint-murs', paint: { 'fill-extrusion-color': realColor(0), 'fill-extrusion-height': height, 'fill-extrusion-base': base } });
  map.addLayer({ ...painted, id: 'peint-toits', paint: { 'fill-extrusion-color': realColor(0.3), 'fill-extrusion-height': ['+', height, 0.6], 'fill-extrusion-base': height } });
  classes.forEach(c => {
    map.addImage('facade-' + c.id, facade(c.day, c.min >= 25));
    const common = {
      type: 'fill-extrusion', source: original.source,
      'source-layer': original['source-layer'], minzoom: 14,
      filter: ['all', ['>=', height, c.min], ['<', height, c.max], ['!=', ['get', 'hide_3d'], true], ['!', ['has', 'colour']]]
    };
    map.addLayer({ ...common, id: 'walls-' + c.id, paint: {
      'fill-extrusion-pattern': 'facade-' + c.id,
      'fill-extrusion-height': height, 'fill-extrusion-base': base } });
    map.addLayer({ ...common, id: 'roof-' + c.id, paint: {
      'fill-extrusion-color': c.day,
      'fill-extrusion-height': ['+', height, 0.6], 'fill-extrusion-base': height } });
  });
});

// Ambiances : jour, coucher de soleil, nuit
const MOODS = {
  jour:    { sol:'#dcc59a', eau:'#2f93c9', vert:'#79ab55', route:'#59616c', feuille:'#3f8a45', ciel:'#6fb8ee', horizon:'#d9efff', lumiere:'#ffffff', suivant:'coucher', bouton:'Coucher de soleil' },
  coucher: { sol:'#d69a6c', eau:'#5a6fa8', vert:'#7d8a45', route:'#5a4a55', feuille:'#4f7038', ciel:'#4b3f8f', horizon:'#ff9a62', lumiere:'#ffb067', suivant:'nuit', bouton:'Nuit' },
  nuit:    { sol:'#1b2436', eau:'#0d2745', vert:'#17352b', route:'#3d465a', feuille:'#1f4a38', ciel:'#050a1c', horizon:'#24365f', lumiere:'#8fa8ff', suivant:'tableau', bouton:'Tableau de bord' },
  tableau: { sol:'#121418', eau:'#0a2236', vert:'#14291f', route:'#566074', feuille:'#22503a', ciel:'#05070c', horizon:'#1a2230', lumiere:'#dbe4ff', suivant:'jour', bouton:'Jour' }
};
let mood = 'jour';

function applyMood() {
  setTimeout(() => { shadeRelief(); shadeRoads(); }, 0);
  const m = MOODS[mood];
  night = mood === 'nuit';
  window.Carte3D.dark = night || mood === 'tableau';
  map.getStyle().layers.forEach(l => {
    const src = l['source-layer'];
    if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', m.sol);
    if (l.type === 'fill') {
      const color = src === 'water' ? m.eau : (src === 'park' || /wood|grass|park|pitch|cemetery/.test(l.id)) ? m.vert : src === 'landuse' ? m.sol : null;
      if (color) map.setPaintProperty(l.id, 'fill-color', color);
    }
    if (l.type === 'line' && src === 'transportation' && !/rail|path|^rue-/.test(l.id)) map.setPaintProperty(l.id, 'line-color', /casing/.test(l.id) ? m.sol : m.route);
    if (l.type === 'symbol') {
      const dark = mood === 'nuit' || mood === 'tableau';
      map.setPaintProperty(l.id, 'text-color', dark ? '#c3ccda' : '#2c3440');
      map.setPaintProperty(l.id, 'text-halo-color', dark ? '#121418' : '#ffffff');
    }
  });
  classes.forEach(c => {
    const color = mood === 'tableau' ? { a:'#2a303a', b:'#323a46', c:'#3d4756', d:'#4a566a', e:'#5b6a84' }[c.id] : night ? c.night : c.day;
    map.updateImage('facade-' + c.id, facade(color, c.min >= 25));
    map.setPaintProperty('roof-' + c.id, 'fill-extrusion-color', color);
  });
  if (map.getLayer('peint-murs')) {
    const shade = mood === 'nuit' || mood === 'tableau' ? 0.65 : 0;
    map.setPaintProperty('peint-murs', 'fill-extrusion-color', realColor(shade));
    map.setPaintProperty('peint-toits', 'fill-extrusion-color', realColor(Math.min(0.9, shade + 0.3)));
  }
  map.setSky({ 'sky-color': m.ciel, 'horizon-color': m.horizon, 'fog-color': m.horizon, 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.7 });
  map.setLight({ anchor: 'map', color: m.lumiere, intensity: night ? 0.2 : 0.45, position: [1.3, mood === 'coucher' ? 270 : 200, mood === 'coucher' ? 75 : 45] });
  if (map.getLayer('trees')) map.setPaintProperty('trees', 'fill-extrusion-color', ['match', ['get', 'part'], 'trunk', '#6b4a32', m.feuille]);
}
// Arbres : dans les zones vertes et le long des petites rues, autour du centre de la vue
function plantTrees() {
  if (options.trees === false || (window.THREE && window.Carte3D.vie && options.life !== false)) return;
  const source = map.getSource('trees');
  if (!source) return;
  const features = [], seen = new Set();
  const c = map.getCenter(), kx = 111320 * Math.cos(c.lat * Math.PI / 180), ky = 111320;
  const near = (x, y) => Math.hypot((x - c.lng) * kx, (y - c.lat) * ky) < 400;
  const ring = (x, y, r) => [[0,1,2,3,4,5,6].map(i => [x + r * Math.cos(i * Math.PI / 3) / kx, y + r * Math.sin(i * Math.PI / 3) / ky])];
  const add = (x, y) => {
    const key = Math.round(x * kx / 9) + ':' + Math.round(y * ky / 9);
    if (seen.size >= 500 || seen.has(key) || !near(x, y)) return;
    seen.add(key);
    const size = 1 + (seen.size % 4) * 0.18;
    [['trunk', 0.35, 0, 2.2], ['leaf', 2.4, 2.2, 4], ['leaf', 1.5, 4, 5.6]].forEach(([part, r, base, top]) =>
      features.push({ type: 'Feature', properties: { part, base: base * size, top: top * size },
        geometry: { type: 'Polygon', coordinates: ring(x, y, r * size) } }));
  };
  if (map.getZoom() >= 15) {
    const query = sourceLayer => map.querySourceFeatures('openmaptiles', { sourceLayer });
    [...query('park'), ...query('landcover').filter(f => /wood|grass/.test(f.properties.class))].forEach(f => {
      const g = f.geometry;
      const polygons = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      polygons.forEach(([outer]) => {
        const step = 16;
        for (let dx = -400; dx <= 400; dx += step) for (let dy = -400; dy <= 400; dy += step) {
          const x = c.lng + (dx + (dy % 3) * 2) / kx, y = c.lat + dy / ky;
          let inside = false;
          for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) {
            const [xi, yi] = outer[i], [xj, yj] = outer[j];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
          }
          if (inside) add(x, y);
        }
      });
    });
    query('transportation').filter(f => /^(minor|tertiary|secondary)$/.test(f.properties.class)).forEach(f => {
      const g = f.geometry;
      const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      lines.forEach(line => {
        for (let i = 1; i < line.length; i++) {
          const [x1, y1] = line[i - 1], [x2, y2] = line[i];
          const dx = (x2 - x1) * kx, dy = (y2 - y1) * ky, len = Math.hypot(dx, dy);
          for (let d = 12; d < len; d += 28)
            add(x1 + (x2 - x1) * d / len - dy / len * 8 / kx, y1 + (y2 - y1) * d / len + dx / len * 8 / ky);
        }
      });
    });
  }
  source.setData({ type: 'FeatureCollection', features });
}
// Carte épurée : sans cartouches de routes ni commerces, noms de rues en gros plan seulement
function declutter() {
  if (options.labels === 'tout') return;
  map.getStyle().layers.forEach(l => {
    if (l.type !== 'symbol') return;
    const src = l['source-layer'];
    if (src === 'poi' || src === 'housenumber' || /shield|oneway/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
    else if (src === 'transportation_name') map.setLayerZoomRange(l.id, 16.5, 24);
  });
}
// Relief : altitudes ouvertes (Terrain Tiles), ombrage, teintes d'altitude et textures du sol
const TEXTURES = { wood:['#3f7040','#2c5531'], grass:['#86ad5c','#739a4a'], farmland:['#b9b46a','#9a9a50'], sand:['#e3cd94','#cdb477'], rock:['#9a938a','#7d766e'], wetland:['#6f9a80','#4f7d86'], ice:['#eef6fb','#d5e6f2'] };
const textures = {};
function texture(name) {
  return textures[mood + name] || (textures[mood + name] = paintTexture(name));
}
function paintTexture(name) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), [ground, detail] = TEXTURES[name];
  g.fillStyle = ground; g.fillRect(0, 0, 128, 128);
  let seed = name.length * 97;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  g.fillStyle = detail;
  for (let i = 0; i < 420; i++) {
    const x = rnd() * 122, y = rnd() * 122;
    if (name === 'farmland') g.fillRect(x, Math.floor(y / 8) * 8, 7, 3);
    else if (name === 'wood') { g.beginPath(); g.arc(x + 3, y + 3, 1.5 + rnd() * 2.5, 0, 7); g.fill(); }
    else g.fillRect(x, y, 1 + rnd() * 3, name === 'grass' ? 4 : 2);
  }
  if (window.Carte3D.Noise) {
    const noise = new window.Carte3D.Noise(name.length * 31);
    noise.SetNoiseType(window.Carte3D.Noise.NoiseType.OpenSimplex2);
    noise.SetFractalType(window.Carte3D.Noise.FractalType.FBm);
    noise.SetFrequency(0.035);
    const image = g.getImageData(0, 0, 128, 128), px = image.data;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      // Mélange de quatre copies décalées : les bords se raccordent
      const u = x / 128, v = y / 128;
      const n = noise.GetNoise(x, y) * (1 - u) * (1 - v) + noise.GetNoise(x - 128, y) * u * (1 - v) + noise.GetNoise(x, y - 128) * (1 - u) * v + noise.GetNoise(x - 128, y - 128) * u * v;
      const i = (y * 128 + x) * 4, light = 1 + n * 0.3;
      px[i] *= light; px[i + 1] *= light; px[i + 2] *= light;
    }
    g.putImageData(image, 0, 0);
  }
  if (mood !== 'jour') { g.fillStyle = mood === 'coucher' ? 'rgba(90,30,40,.3)' : 'rgba(8,12,22,.72)'; g.fillRect(0, 0, 128, 128); }
  return g.getImageData(0, 0, 128, 128);
}
// Vagues : un motif sans raccord qui avance
function waves(t) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = MOODS[mood].eau; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = mood === 'nuit' || mood === 'tableau' ? 'rgba(130,180,230,.16)' : 'rgba(255,255,255,.32)';
  g.lineWidth = 1.5;
  for (let row = 0; row < 4; row++) {
    g.beginPath();
    for (let x = 0; x <= 64; x += 4) {
      const y = row * 16 + 8 + Math.sin((x / 64) * Math.PI * 4 + t + row * 1.7) * 2.5;
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  return g.getImageData(0, 0, 64, 64);
}
function addWaves() {
  const layers = map.getStyle().layers;
  const i = layers.map(l => l['source-layer']).lastIndexOf('water');
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  map.addImage('vagues', waves(0));
  map.addLayer({ id: 'vagues', type: 'fill', minzoom: 9, source: 'openmaptiles', 'source-layer': 'water', filter: ['!=', ['get', 'brunnel'], 'tunnel'],
    paint: { 'fill-pattern': 'vagues' } }, (layers.slice(i + 1).find(l => l.type !== 'symbol' && l['source-layer'] !== 'water') || {}).id);
  let t = 0;
  if (!calm) { const waving = setInterval(() => { if (map.getZoom() >= 10 && !document.hidden && !show.leger) map.updateImage('vagues', waves(t += 0.5)); }, 200);
  map.on('remove', () => clearInterval(waving));
  }
}
// Routes à l'échelle (mètres) : trottoirs, bordures, chaussée et marquages
const ROAD_WIDTHS = ['match', ['get', 'class'], 'motorway', 14, 'trunk', 11, 'primary', 9.5, 'secondary', 8.5, 'tertiary', 7, 'minor', 5, 'service', 3, 5];
function metres(extra, factor = 1) {
  const at = zoom => ['*', ['+', ['*', ROAD_WIDTHS, factor], extra], Math.pow(2, zoom) / 78271];
  return ['interpolate', ['exponential', 2], ['zoom'], 15, at(15), 21, at(21)];
}
function addRoads() {
  const layers = map.getStyle().layers;
  // Les routes simples du fond de carte s'arrêtent là où les nôtres commencent
  layers.forEach(l => {
    if (l.type === 'line' && l['source-layer'] === 'transportation' && !/rail|path|pedestrian|ferry|pier/.test(l.id)) map.setLayerZoomRange(l.id, l.minzoom || 0, 15);
  });
  const before = (layers.find(l => l.type === 'symbol') || {}).id;
  const filter = ['all', ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'], true, false], ['!=', ['get', 'brunnel'], 'tunnel']];
  const main = ['all', filter, ['match', ['get', 'class'], ['service'], false, true]];
  const add = (id, paint, cap, only) => map.addLayer({ id, type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 15,
    filter: only || filter, layout: { 'line-cap': cap || 'round', 'line-join': 'round' }, paint }, before);
  add('rue-trottoir', { 'line-width': metres(2.6) });
  add('rue-bordure', { 'line-width': metres(0.5) });
  add('rue-chaussee', { 'line-width': metres(0) });
  add('rue-rives', { 'line-gap-width': metres(-1.2), 'line-width': metres(0.15, 0) }, 'butt', main);
  add('rue-axe', { 'line-width': metres(0.2, 0), 'line-dasharray': [14, 14] }, 'butt', main);
}
function shadeRoads() {
  const dark = mood === 'nuit' || mood === 'tableau';
  const colors = { trottoir: dark ? '#353b47' : '#cbbfae', bordure: dark ? '#6a7383' : '#efe9de', chaussee: dark ? '#20252e' : '#50545b',
    rives: dark ? '#aab4c4' : '#f4f4f0', axe: dark ? '#e6c35c' : '#ffd23f' };
  Object.entries(colors).forEach(([name, color]) => { if (map.getLayer('rue-' + name)) map.setPaintProperty('rue-' + name, 'line-color', color); });
}
function addRelief() {
  const layers = map.getStyle().layers;
  const before = (layers.find(l => /^water/.test(l['source-layer'] || '')) || {}).id;
  Object.keys(TEXTURES).forEach(name => {
    map.addImage('sol-' + name, texture(name), { pixelRatio: 2 });
    map.addLayer({ id: 'sol-' + name, type: 'fill', minzoom: 9, source: 'openmaptiles', 'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], name], paint: { 'fill-pattern': 'sol-' + name, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.75, 16, 0.3] } }, before);
  });
  if (options.relief === false) return;
  const dem = { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 14,
    attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles (Mapzen) et ses sources</a>' };
  map.addSource('relief', dem); map.addSource('ombres', { ...dem });
  const firstFill = (layers.find(l => l.type === 'fill') || {}).id;
  try {
    map.addLayer({ id: 'altitude', type: 'color-relief', source: 'ombres', minzoom: 7, maxzoom: 14, paint: { 'color-relief-opacity': 0.55, 'color-relief-color': ['interpolate', ['linear'], ['elevation'],
      0, '#8fae6a', 300, '#b4b377', 900, '#b5925f', 1800, '#8c7564', 3000, '#aaa6a4', 4200, '#ffffff'] } }, firstFill);
  } catch (e) { console.warn('Carte3D : teintes d’altitude indisponibles.'); }
  map.addLayer({ id: 'ombrage', type: 'hillshade', source: 'ombres', minzoom: 7, paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 14, 0] } }, before);
  let raised = null;
  const level = () => {
    const z = map.getZoom(), wanted = z >= 8 && z < 13.5;
    if (wanted !== raised) { raised = wanted; map.setTerrain(wanted ? { source: 'relief', exaggeration: 1 } : null); }
  };
  map.on('zoomend', level);
  level();
}
function shadeRelief() {
  Object.keys(TEXTURES).forEach(name => { if (map.getLayer('sol-' + name)) map.updateImage('sol-' + name, texture(name)); });
  const dark = mood === 'nuit' || mood === 'tableau';
  if (map.getLayer('altitude')) map.setPaintProperty('altitude', 'color-relief-opacity', dark ? 0.12 : mood === 'coucher' ? 0.35 : 0.55);
  if (map.getLayer('ombrage')) {
    map.setPaintProperty('ombrage', 'hillshade-highlight-color', dark ? '#3a4660' : '#fff4dc');
    map.setPaintProperty('ombrage', 'hillshade-shadow-color', dark ? '#000000' : '#4a3a2c');
  }
}
map.on('load', () => {
  addRelief();
  addRoads();
  addWaves();
  declutter();
  map.addSource('trees', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'trees', type: 'fill-extrusion', source: 'trees', minzoom: 15, paint: {
    'fill-extrusion-color': '#3f8a45', 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'top'] } });
  applyMood();
  life = options.life !== false && window.THREE && window.Carte3D.vie ? window.Carte3D.vie(map, options) : null;
  let timer;
  const later = () => { clearTimeout(timer); timer = setTimeout(() => { plantTrees(); if (life) life.refresh(); }, 700); };
  map.on('moveend', later);
  map.on('sourcedata', e => { if (e.sourceId === 'openmaptiles' || e.sourceId === 'relief' || e.sourceId === 'worldcover') later(); });
  later();
});

if (MOODS[options.mood]) mood = options.mood;
let manual = !!options.mood;
const weather = options.meteo && window.Carte3D.meteo(map, day => {
  if (manual) return;
  change(day ? 'jour' : 'nuit');
  if (options.onMood) options.onMood(MOODS[mood].bouton);
}, options.meteoTarget);
function setMood(name) { manual = true; change(name); }
function change(name) {
  if (!MOODS[name]) return;
  mood = name;
  if (map.getLayer('walls-a')) applyMood();
}
return {
  map, setMood,
  setShow(name, on) {
    if (!(name in show)) return;
    show[name] = !!on;
    if (name === 'meteo' && weather) weather.enable(!!on);
    if (name === 'leger') map.setPixelRatio(on ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    if (life) life.refresh();
  },
  previewWeather: kind => weather && weather.preview(kind),
  getMood: () => mood,
  nextMood() { setMood(MOODS[mood].suivant); return MOODS[mood].bouton; }
};
} };

/* Météo en direct : données Open-Meteo.com (CC BY 4.0, API gratuite non commerciale) */
window.Carte3D.meteo = function (map, onDayChange, target) {
  const box = map.getContainer();
  const make = (tag, css) => { const e = document.createElement(tag); e.style.cssText = css; box.appendChild(e); return e; };
  const sky = make('canvas', 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none');
  const badge = make('div', (target ? 'margin-top:12px;border:1px solid #c5ced8;' : 'position:absolute;left:10px;bottom:62px;') + 'background:#fff;color:#122;padding:6px 10px;border-radius:8px;font:13px system-ui;box-shadow:0 2px 8px #0004;display:none');
  if (target) target.appendChild(badge);
  const g = sky.getContext('2d');
  // Trois formes de nuages dessinées une fois, puis réutilisées
  function cloudShape(seed) {
    const sprite = document.createElement('canvas'); sprite.width = 256; sprite.height = 128;
    const p = sprite.getContext('2d'), N = window.Carte3D.Noise;
    if (!N) {
      const fill = p.createRadialGradient(128, 64, 0, 128, 64, 64);
      fill.addColorStop(0, 'rgba(255,255,255,.9)'); fill.addColorStop(1, 'rgba(255,255,255,0)');
      p.fillStyle = fill; p.fillRect(0, 0, 256, 128);
      return sprite;
    }
    const noise = new N(seed);
    noise.SetNoiseType(N.NoiseType.OpenSimplex2); noise.SetFractalType(N.FractalType.FBm); noise.SetFractalOctaves(5); noise.SetFrequency(0.018);
    const image = p.createImageData(256, 128), px = image.data;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
      const edge = 1 - Math.hypot((x - 128) / 128, (y - 64) / 64);
      const alpha = Math.max(0, Math.min(1, (edge + noise.GetNoise(x, y) * 0.8 - 0.2) * 2)) * Math.max(0, Math.min(1, edge * 4));
      const i = (y * 256 + x) * 4, shade = 255 - Math.max(0, y - 64);
      px[i] = shade; px[i + 1] = shade; px[i + 2] = 255; px[i + 3] = alpha * 235;
    }
    p.putImageData(image, 0, 0);
    return sprite;
  }
  const puffs = [11, 47, 93].map(cloudShape);
  let enabled = true, clouds = [], wind = 0, from = 270, foggy = false, preview = null;
  map.on('zoomend', () => { cancelAnimationFrame(frame); draw(); });
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drops = [], snow = false, veil = 0, frame = 0, last = null, request = 0;

  function draw() {
    const w = box.clientWidth, h = box.clientHeight;
    if (sky.width !== w || sky.height !== h) { sky.width = w; sky.height = h; }
    else g.clearRect(0, 0, w, h);
    const far = map.getZoom() < 13;
    g.fillStyle = 'rgba(120,130,145,' + (far || foggy ? veil : 0) + ')'; g.fillRect(0, 0, w, h);
    const b = map.getBearing() * Math.PI / 180, a = from * Math.PI / 180, u = -Math.sin(a), v = -Math.cos(a);
    const vx = u * Math.cos(b) - v * Math.sin(b), vy = -(u * Math.sin(b) + v * Math.cos(b));
    if (far) clouds.forEach((n, k) => {
      const size = w * n.s, puff = puffs[k % puffs.length];
      g.globalAlpha = 0.45; g.drawImage(puff, n.x * (w + size) - size, n.y * h, size, size / 2); g.globalAlpha = 1;
      if (!calm) {
        const step = (0.0004 + wind * 0.00004) * n.v;
        n.x = (n.x + vx * step + 1) % 1; n.y = (n.y + vy * step + 1) % 1;
      }
    });
    g.strokeStyle = 'rgba(190,215,255,.65)'; g.fillStyle = 'rgba(255,255,255,.9)';
    drops.forEach(d => {
      const x = d.x * w, y = d.y * h;
      g.beginPath();
      if (snow) { g.arc(x, y, 2, 0, 7); g.fill(); }
      else { g.moveTo(x, y); g.lineTo(x - 3, y + 16); g.stroke(); }
      if (!calm) { d.y = (d.y + (snow ? 0.002 : 0.018) * d.v) % 1; }
    });
    if ((drops.length || clouds.length) && !calm) frame = requestAnimationFrame(draw);
  }

  function show(now) {
    const code = now.weather_code;
    snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
    const rain = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
    const fog = code === 45 || code === 48;
    veil = fog ? 0.4 : now.cloud_cover / 100 * 0.18;
    drops = rain || snow ? Array.from({ length: code >= 95 ? 260 : 150 }, () => ({ x: Math.random(), y: Math.random(), v: 0.7 + Math.random() * 0.6 })) : [];
    wind = now.wind_speed_10m;
    from = now.wind_direction_10m ?? 270;
    foggy = fog;
    clouds = Array.from({ length: Math.round(now.cloud_cover / 10) }, (_, i) => ({ x: Math.random(), y: (i % 5) * 0.13 + Math.random() * 0.08, s: 0.5 + Math.random() * 0.5, v: 0.6 + Math.random() * 0.8 }));
    cancelAnimationFrame(frame); draw();
    const label = code >= 95 ? 'Orage' : snow ? 'Neige' : rain ? 'Pluie' : fog ? 'Brouillard' : now.cloud_cover > 60 ? 'Couvert' : now.cloud_cover > 20 ? 'Nuageux' : 'Ciel dégagé';
    badge.style.display = 'block';
    badge.innerHTML = '<b></b><br><a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo.com</a>';
    badge.firstChild.textContent = Math.round(now.temperature_2m) + ' °C, ' + label + ', vent ' + Math.round(now.wind_speed_10m) + ' km/h';
    if (preview) badge.firstChild.textContent = 'Aperçu, pas la météo réelle : ' + label;
    else onDayChange(now.is_day === 1);
  }
  function hide() {
    request++; last = null; drops = []; clouds = []; veil = 0;
    cancelAnimationFrame(frame); draw(); badge.style.display = 'none';
  }

  async function update() {
    if (preview || !enabled) return;
    if (map.getZoom() < 8) return hide();
    const c = map.getCenter().wrap();
    if (last && Date.now() - last.time < 600000 && Math.abs(c.lat - last.lat) < 0.05 && Math.abs(c.lng - last.lng) < 0.05) return;
    last = { lat: c.lat, lng: c.lng, time: Date.now() };
    const mine = ++request;
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + c.lat.toFixed(3) + '&longitude=' + c.lng.toFixed(3) + '&current=temperature_2m,weather_code,cloud_cover,is_day,wind_speed_10m,wind_direction_10m');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      if (mine === request) show(data.current);
    } catch (err) {
      if (mine === request) { hide(); console.warn('Météo indisponible :', err.message); }
    }
  }
  map.on('moveend', update);
  const refreshing = setInterval(update, 600000);
  map.on('remove', () => clearInterval(refreshing));
  update();
  const SAMPLES = { nuages: 3, pluie: 63, neige: 73, orage: 95 };
  return { enable(on) {
    enabled = on; preview = null; hide();
    if (on) update();
  }, preview(kind) {
    if (!enabled) return;
    preview = SAMPLES[kind] ? kind : null;
    request++; last = null;
    if (preview) show({ weather_code: SAMPLES[kind], cloud_cover: 90, temperature_2m: 0, wind_speed_10m: 20 });
    else update();
  } };
};
