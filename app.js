const $ = id => document.getElementById(id);
const say = t => $('msg').textContent = t;
let here = [1.2123, 6.1319];   // Lomé par défaut
let night = false, request = 0;

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  center: here, zoom: 16, pitch: 62, bearing: -30, maxPitch: 80,
  canvasContextAttributes: { antialias: true }
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }));
map.on('error', e => console.warn('Carte :', e.error && e.error.message));
const marker = new maplibregl.Marker({ color: '#ef4444' }).setLngLat(here).addTo(map);
let destMarker;

// Fenêtres dessinées sur une couleur de mur
function facade(wall) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = wall; g.fillRect(0, 0, 64, 64);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const lit = night && (i * 7 + j * 5) % 9 < 4;
    g.fillStyle = lit ? '#ffd27a' : night ? '#141b29' : '#4a6a85';
    g.fillRect(i * 16 + 4, j * 16 + 4, 8, 9);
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

map.on('style.load', () => {
  map.setProjection({ type: 'globe' });
  const original = map.getStyle().layers.find(l => l.type === 'fill-extrusion');
  if (!original) return say('Calque des bâtiments introuvable.');
  map.setLayoutProperty(original.id, 'visibility', 'none');
  classes.forEach(c => {
    map.addImage('facade-' + c.id, facade(c.day));
    const common = {
      type: 'fill-extrusion', source: original.source,
      'source-layer': original['source-layer'], minzoom: 14,
      filter: ['all', ['>=', height, c.min], ['<', height, c.max], ['!=', ['get', 'hide_3d'], true]]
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
  nuit:    { sol:'#1b2436', eau:'#0d2745', vert:'#17352b', route:'#3d465a', feuille:'#1f4a38', ciel:'#050a1c', horizon:'#24365f', lumiere:'#8fa8ff', suivant:'jour', bouton:'Jour' }
};
let mood = 'jour';

function applyMood() {
  const m = MOODS[mood];
  night = mood === 'nuit';
  map.getStyle().layers.forEach(l => {
    const src = l['source-layer'];
    if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', m.sol);
    if (l.type === 'fill') {
      const color = src === 'water' ? m.eau : (src === 'park' || /wood|grass|park|pitch|cemetery/.test(l.id)) ? m.vert : src === 'landuse' ? m.sol : null;
      if (color) map.setPaintProperty(l.id, 'fill-color', color);
    }
    if (l.type === 'line' && src === 'transportation' && !/rail|path|casing/.test(l.id)) map.setPaintProperty(l.id, 'line-color', m.route);
  });
  classes.forEach(c => {
    const color = night ? c.night : c.day;
    map.updateImage('facade-' + c.id, facade(color));
    map.setPaintProperty('roof-' + c.id, 'fill-extrusion-color', color);
  });
  map.setSky({ 'sky-color': m.ciel, 'horizon-color': m.horizon, 'fog-color': m.horizon, 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.7 });
  map.setLight({ anchor: 'map', color: m.lumiere, intensity: night ? 0.2 : 0.45, position: [1.3, mood === 'coucher' ? 270 : 200, mood === 'coucher' ? 75 : 45] });
  if (map.getLayer('trees')) map.setPaintProperty('trees', 'fill-extrusion-color', ['match', ['get', 'part'], 'trunk', '#6b4a32', m.feuille]);
  $('night').textContent = m.bouton;
}
$('night').onclick = () => {
  if (!map.getLayer('walls-a')) return;
  mood = MOODS[mood].suivant;
  applyMood();
};

// Arbres : dans les zones vertes et le long des petites rues, autour du centre de la vue
function plantTrees() {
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
map.on('load', () => {
  map.addSource('trees', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'trees', type: 'fill-extrusion', source: 'trees', minzoom: 15, paint: {
    'fill-extrusion-color': '#3f8a45', 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'top'] } });
  applyMood();
  map.once('idle', plantTrees);
  map.on('moveend', () => map.once('idle', plantTrees));
});

function menu(open) {
  $('panel').classList.toggle('open', open);
  $('menu').textContent = open ? '✕' : '☰';
  $('menu').setAttribute('aria-expanded', open);
  $('menu').setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
}
$('menu').onclick = () => menu(!$('panel').classList.contains('open'));
map.on('click', () => menu(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
// Une action choisie referme le menu pour laisser voir la carte
$('panel').addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('form')) menu(false); });

$('world').onclick = () => map.flyTo({ center: here, zoom: 1.5, pitch: 0, bearing: 0 });

$('me').onclick = () => {
  if (!navigator.geolocation) return say('Géolocalisation non disponible.');
  say('Recherche de votre position…');
  navigator.geolocation.getCurrentPosition(p => {
    here = [p.coords.longitude, p.coords.latitude];
    marker.setLngLat(here);
    map.flyTo({ center: here, zoom: 16.5, pitch: 62 });
    say('Position trouvée (précision : ' + Math.round(p.coords.accuracy) + ' m).');
  }, () => say('Position refusée ou introuvable. Vérifiez les autorisations du navigateur.'),
  { enableHighAccuracy: true, timeout: 10000 });
};

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

$('search').onsubmit = async e => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (!q) return;
  say('Recherche…'); $('results').replaceChildren();
  try {
    const data = await getJSON('https://photon.komoot.io/api/?limit=5&lang=fr&q=' + encodeURIComponent(q));
    if (!data.features.length) return say('Aucun résultat. Ajoutez la ville ou le pays.');
    data.features.forEach(f => {
      const p = f.properties, b = document.createElement('button');
      b.type = 'button';
      b.textContent = [p.name || p.street, p.city, p.country].filter(Boolean).join(', ');
      b.onclick = () => go(f.geometry.coordinates, b.textContent);
      $('results').append(b);
    });
    say('Choisissez un résultat.');
  } catch (err) { say('Recherche impossible : ' + err.message); }
};

function clearRoute() {
  request++;
  if (map.getLayer('route')) map.removeLayer('route');
  if (map.getSource('route')) map.removeSource('route');
}
$('clear').onclick = () => { clearRoute(); destMarker?.remove(); say('Trajet effacé.'); };

async function go(dest, name) {
  $('results').replaceChildren();
  clearRoute();
  const mine = request;
  destMarker?.remove();
  destMarker = new maplibregl.Marker({ color: '#2563eb' }).setLngLat(dest).addTo(map);
  say('Calcul de l’itinéraire…');
  try {
    const data = await getJSON(`https://router.project-osrm.org/route/v1/driving/${here};${dest}?overview=full&geometries=geojson`);
    if (mine !== request) return;
    const route = data.routes[0];
    map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: route.geometry } });
    map.addLayer({ id: 'route', type: 'line', source: 'route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#2563eb', 'line-width': 6 } });
    const bounds = new maplibregl.LngLatBounds();
    route.geometry.coordinates.forEach(c => bounds.extend(c));
    map.fitBounds(bounds, { padding: 80, pitch: 30 });
    say(`${name} : ${(route.distance / 1000).toFixed(1)} km, environ ${Math.round(route.duration / 60)} min en voiture.`);
  } catch (err) {
    if (mine !== request) return;
    map.flyTo({ center: dest, zoom: 16, pitch: 62 });
    say('Lieu affiché. Aucun itinéraire routier trouvé.');
  }
}
