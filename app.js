const $ = id => document.getElementById(id);
const say = t => $('msg').textContent = t;
let here = [1.2123, 6.1319];   // Lomé par défaut
let request = 0;

// Un lien partagé contient la vue : #vue=longitude,latitude,zoom,inclinaison,rotation
const shared = (location.hash.match(/^#vue=(.+)$/) || [])[1];
const view = shared ? shared.split(',').map(Number) : [];
const valid = view.length === 5 && view.every(Number.isFinite) && Math.abs(view[0]) <= 180 && Math.abs(view[1]) <= 90;
const carte = Carte3D.create({ container: 'map', center: valid ? [view[0], view[1]] : here,
  zoom: valid ? view[2] : undefined, pitch: valid ? view[3] : undefined, bearing: valid ? view[4] : undefined, meteo: true, mood: 'tableau', meteoTarget: $('panel'),
  onMood: label => { $('night').textContent = label; setTimeout(() => { buildings.refresh(); ground.refresh(); }, 50); } });
const map = carte.map;
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }));
map.addControl(new maplibregl.FullscreenControl());
map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }));
map.addControl(new maplibregl.ScaleControl(), 'bottom-right');
let marker = null;   // n'apparaît qu'après « Ma position »
let destMarker;

$('night').onclick = () => { $('night').textContent = carte.nextMood(); setTimeout(() => { buildings.refresh(); ground.refresh(); }, 50); };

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

const nasa = Carte3D.nasa(map);
Carte3D.monuments(map);
const buildings = Carte3D.batiments(map);
const places = Carte3D.lieux(map);
const ground = Carte3D.sol(map);
$('ground').onchange = e => { ground.set(e.target.checked); carte.setShow('arbres', document.querySelector('[data-show="arbres"]').checked); };
$('pois').onchange = e => places.set(e.target.checked);
$('footprints').onchange = e => buildings.set(e.target.checked);
// Les données NASA se regardent de loin
const fromSpace = () => { if (map.getZoom() > 6) map.flyTo({ zoom: 3, pitch: 0, bearing: 0 }); };
$('nasa').onchange = e => {
  const name = e.target.value;
  $('daybox').hidden = name !== 'satellite';
  if (name !== 'satellite') menu(false);
  say(nasa.view(name));
  if (name) fromSpace();
};
// Curseur : à droite, hier ; à gauche, il y a 30 jours
const daysAgo = () => 31 - Number($('day').value);
$('day').oninput = () => { const n = daysAgo(); $('daytext').textContent = n === 1 ? 'hier' : 'il y a ' + n + ' jours'; };
$('day').onchange = () => say(nasa.setDay(daysAgo()));

$('events').onchange = async e => {
  const on = e.target.checked;
  menu(false);
  if (on) { say('Chargement des événements…'); fromSpace(); }
  try { say(await nasa.events(on)); }
  catch (err) { e.target.checked = false; say('Événements NASA indisponibles : ' + err.message); }
};

// Choix d'affichage, gardés sur ce téléphone
let choices = {};
try { choices = JSON.parse(localStorage.getItem('carte3d-affichage')) || {}; } catch (e) { choices = {}; }
document.querySelectorAll('[data-show]').forEach(box => {
  const name = box.dataset.show;
  if (name in choices) { box.checked = choices[name]; map.once('load', () => carte.setShow(name, box.checked)); }
  box.onchange = () => {
    carte.setShow(name, box.checked);
    choices[name] = box.checked;
    try { localStorage.setItem('carte3d-affichage', JSON.stringify(choices)); } catch (e) { /* stockage indisponible */ }
  };
});

$('share').onclick = async () => {
  const c = map.getCenter().wrap();
  const link = location.origin + location.pathname + '#vue=' +
    [c.lng.toFixed(5), c.lat.toFixed(5), map.getZoom().toFixed(2), map.getPitch().toFixed(0), map.getBearing().toFixed(0)].join(',');
  try {
    if (navigator.share) await navigator.share({ title: 'Carte-3D', url: link });
    else { await navigator.clipboard.writeText(link); say('Lien copié.'); }
  } catch (err) {
    // Partage annulé par la personne : rien à signaler
    if (err.name !== 'AbortError') say('Copiez ce lien : ' + link);
  }
};

$('places').onchange = e => {
  if (!e.target.value) return;
  const [lng, lat, zoom] = e.target.value.split(',').map(Number);
  e.target.value = ''; menu(false);
  map.flyTo({ center: [lng, lat], zoom, pitch: 62 });
};

$('preview').onchange = e => { menu(false);
  carte.previewWeather(e.target.value);
  if (e.target.value === 'nuages' && map.getZoom() >= 13) map.easeTo({ zoom: 12.5, duration: 600 }); };

$('world').onclick = () => map.flyTo({ center: here, zoom: 1.5, pitch: 0, bearing: 0 });

$('me').onclick = () => {
  if (!navigator.geolocation) return say('Géolocalisation non disponible.');
  say('Recherche de votre position…');
  navigator.geolocation.getCurrentPosition(p => {
    here = [p.coords.longitude, p.coords.latitude];
    if (!marker) marker = new maplibregl.Marker({ color: '#ef4444' });
    marker.setLngLat(here).addTo(map);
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
  for (const id of ['route', 'route-glow', 'route-alt']) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource('route')) map.removeSource('route');
}
$('clear').onclick = () => { clearRoute(); destMarker?.remove(); marker?.remove(); say('Trajet effacé.'); };

let routes = [], chosen = 0, routeName = '';
const routeData = () => ({ type: 'FeatureCollection', features: routes.map((r, i) => ({ type: 'Feature', properties: { chosen: i === chosen, index: i }, geometry: r.geometry })) });
const describe = () => `${routeName} : ${(routes[chosen].distance / 1000).toFixed(1)} km, environ ${Math.round(routes[chosen].duration / 60)} min en voiture.` +
  (routes.length > 1 ? ' Touchez un trajet gris pour le choisir.' : '');
map.on('click', 'route-alt', e => {
  chosen = e.features[0].properties.index;
  map.getSource('route').setData(routeData());
  say(describe());
});

async function go(dest, name) {
  $('results').replaceChildren();
  clearRoute();
  const mine = request;
  destMarker?.remove();
  destMarker = new maplibregl.Marker({ color: '#2563eb' }).setLngLat(dest).addTo(map);
  say('Calcul de l’itinéraire…');
  try {
    const data = await getJSON(`https://router.project-osrm.org/route/v1/driving/${here};${dest}?overview=full&geometries=geojson&alternatives=true`);
    if (mine !== request) return;
    routes = data.routes; chosen = 0; routeName = name;
    const route = routes[0];
    map.addSource('route', { type: 'geojson', data: routeData() });
    const line = (id, selected, paint) => map.addLayer({ id, type: 'line', source: 'route', filter: ['==', ['get', 'chosen'], selected],
      layout: { 'line-cap': 'round', 'line-join': 'round' }, paint });
    line('route-alt', false, { 'line-color': '#8b95a7', 'line-width': 7, 'line-opacity': 0.75 });
    line('route-glow', true, { 'line-color': '#22d3ee', 'line-width': 16, 'line-blur': 10, 'line-opacity': 0.6 });
    line('route', true, { 'line-color': '#7ff0ff', 'line-width': 4 });
    const bounds = new maplibregl.LngLatBounds();
    route.geometry.coordinates.forEach(c => bounds.extend(c));
    map.fitBounds(bounds, { padding: 80, pitch: 30 });
    say(describe());
  } catch (err) {
    if (mine !== request) return;
    map.flyTo({ center: dest, zoom: 16, pitch: 62 });
    say('Lieu affiché. Aucun itinéraire routier trouvé.');
  }
}
