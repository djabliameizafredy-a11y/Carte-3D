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

$('night').onclick = () => {
  if (!map.getLayer('walls-a')) return;
  night = !night;
  classes.forEach(c => {
    const color = night ? c.night : c.day;
    map.updateImage('facade-' + c.id, facade(color));
    map.setPaintProperty('roof-' + c.id, 'fill-extrusion-color', color);
  });
  map.getContainer().querySelector('canvas').style.filter = night ? 'brightness(.65) saturate(1.2)' : '';
  $('night').textContent = night ? 'Jour' : 'Nuit';
};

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
