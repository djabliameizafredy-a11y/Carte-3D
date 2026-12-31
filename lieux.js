/* Lieux (commerces, santé, écoles, culture…) issus d'OpenStreetMap, à toucher (licence MIT). */
window.Carte3D.lieux = function (map) {
  const KINDS = {
    restaurant: ['Restaurant', '#ff8a3d'], fast_food: ['Restauration rapide', '#ff8a3d'], cafe: ['Café', '#c58b5a'], bar: ['Bar', '#b06ad6'],
    hospital: ['Santé', '#ff4d5e'], pharmacy: ['Pharmacie', '#2fd07a'], school: ['École', '#ffc533'], college: ['Université', '#ffc533'],
    bank: ['Banque', '#4aa3ff'], fuel: ['Station-service', '#9aa3ad'], lodging: ['Hôtel', '#7f8cff'], grocery: ['Alimentation', '#38c9b0'],
    shop: ['Commerce', '#38c9b0'], place_of_worship: ['Lieu de culte', '#c9b08a'], museum: ['Musée', '#ff6fb5'], attraction: ['Site à voir', '#ff6fb5'],
    stadium: ['Stade', '#8bd450'], police: ['Police', '#4aa3ff'], post: ['Poste', '#ffc533']
  };
  const names = Object.keys(KINDS);
  const filter = ['all', ['has', 'name'], ['match', ['get', 'class'], names, true, false]];
  const color = ['match', ['get', 'class'], ...names.flatMap(n => [n, KINDS[n][1]]), '#ffffff'];
  let on = true, popup;
  function add() {
    if (map.getLayer('lieux-points')) return;
    const common = { source: 'openmaptiles', 'source-layer': 'poi', minzoom: 16, filter };
    map.addLayer({ ...common, id: 'lieux-points', type: 'circle', paint: {
      'circle-color': color, 'circle-radius': 6, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } });
    map.addLayer({ ...common, id: 'lieux-noms', type: 'symbol', minzoom: 17,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, 1.2], 'text-anchor': 'top' },
      paint: { 'text-color': color, 'text-halo-color': '#121418', 'text-halo-width': 1.5 } });
    map.on('click', 'lieux-points', e => {
      const f = e.features[0];
      if (popup) popup.remove();
      popup = new window.maplibregl.Popup({ offset: 10 }).setLngLat(f.geometry.coordinates)
        .setText(f.properties.name + ' · ' + KINDS[f.properties.class][0]).addTo(map);
    });
  }
  function set(value) {
    on = !!value;
    if (!map.getLayer('lieux-points')) return;
    ['lieux-points', 'lieux-noms'].forEach(id => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'));
    if (!on && popup) popup.remove();
  }
  const start = () => { add(); set(on); };
  if (map.getLayer('walls-a')) start(); else map.once('load', start);
  return { set };
};
