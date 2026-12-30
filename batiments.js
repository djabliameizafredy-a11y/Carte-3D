/* Bâtiments manquants : empreintes Google Open Buildings et Microsoft, réunies par VIDA (ODbL).
   Nécessite la bibliothèque pmtiles (3.x) chargée avant ce fichier. */
window.Carte3D.batiments = function (map) {
  if (!window.pmtiles) return { set() {}, refresh() {} };
  window.maplibregl.addProtocol('pmtiles', new window.pmtiles.Protocol().tile);
  const URL_TUILES = 'pmtiles://https://data.source.coop/vida/google-microsoft-open-buildings/pmtiles/go_ms_building_footprints.pmtiles';
  const area = ['coalesce', ['get', 'area_in_meters'], 60];
  // Plus bas que les bâtiments OpenStreetMap : là où les deux existent, ceux-ci restent visibles
  const height = ['interpolate', ['linear'], area, 20, 2.8, 150, 4, 600, 4.6];
  let on = true;
  const roof = () => window.Carte3D.dark
    ? ['step', area, '#252b35', 60, '#2c3340', 200, '#343d4c']
    : ['step', area, '#c9785a', 40, '#d99c74', 90, '#d8c3a0', 200, '#9fb3bd'];

  function add() {
    if (map.getSource('empreintes')) return;
    map.addSource('empreintes', { type: 'vector', url: URL_TUILES,
      attribution: 'Bâtiments : <a href="https://source.coop/vida/google-microsoft-open-buildings">Google Open Buildings et Microsoft (VIDA), ODbL</a>' });
    const common = { type: 'fill-extrusion', source: 'empreintes', 'source-layer': 'building_footprints', minzoom: 15,
      // Google indique un indice de confiance ; les détections douteuses sont écartées
      filter: ['>=', ['coalesce', ['to-number', ['get', 'confidence']], 1], 0.7] };
    const before = map.getLayer('walls-a') ? 'walls-a' : undefined;
    map.addLayer({ ...common, id: 'empreintes-murs', paint: { 'fill-extrusion-pattern': 'facade-a', 'fill-extrusion-height': height } }, before);
    map.addLayer({ ...common, id: 'empreintes-toits', paint: { 'fill-extrusion-color': roof(),
      'fill-extrusion-base': height, 'fill-extrusion-height': ['+', height, 0.35] } }, before);
  }
  function apply() {
    if (!map.getLayer('walls-a')) return;
    add();
    ['empreintes-murs', 'empreintes-toits'].forEach(id => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'));
    map.setPaintProperty('empreintes-toits', 'fill-extrusion-color', roof());
  }
  map.on('load', apply);
  return { set(value) { on = !!value; apply(); }, refresh: apply };
};
