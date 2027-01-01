/* Repères, tracés, arcs, groupes de points et thème automatique pour Carte3D (licence MIT). */
window.Carte3D.elements = function (carte) {
  const map = carte.map, M = window.maplibregl, items = new Map();
  let count = 0;
  const ready = run => (map.getLayer('walls-a') ? run() : map.once('load', run));
  // Chaque élément sait se retirer
  function keep(undo) {
    const id = ++count;
    items.set(id, undo);
    return { id, remove() { if (items.delete(id)) undo(); } };
  }

  // Repère avec étiquette toujours visible et fiche au toucher
  function marker({ lng, lat, color = '#ef4444', label, popup, draggable = false, onMove }) {
    const m = new M.Marker({ color, draggable }).setLngLat([lng, lat]);
    if (popup) m.setPopup(new M.Popup({ offset: 28 }).setText(popup));
    m.addTo(map);
    if (label) {
      const tag = document.createElement('div');
      tag.textContent = label;
      tag.style.cssText = 'position:absolute;bottom:100%;left:50%;transform:translateX(-50%);white-space:nowrap;background:#171a21;color:#fff;padding:3px 8px;border-radius:6px;font:12px system-ui';
      m.getElement().appendChild(tag);
    }
    if (onMove) m.on('dragend', () => onMove(m.getLngLat()));
    return keep(() => m.remove());
  }

  function line(points, { color = '#7ff0ff', width = 4, dashed = false } = {}) {
    const name = 'ligne-' + (count + 1);
    const handle = keep(() => { if (map.getLayer(name)) { map.removeLayer(name); map.removeSource(name); } });
    ready(() => {
      if (!items.has(handle.id)) return;
      map.addSource(name, { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points } } });
      map.addLayer({ id: name, type: 'line', source: name, layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: Object.assign({ 'line-color': color, 'line-width': width }, dashed ? { 'line-dasharray': [2, 2] } : {}) });
    });
    return handle;
  }

  // Arc entre deux villes (liaisons aériennes, envois…)
  function arc(from, to, options) {
    let dx = to[0] - from[0];
    if (dx > 180) dx -= 360; else if (dx < -180) dx += 360;   // par le plus court
    const dy = to[1] - from[1], bend = 0.2;
    const mid = [from[0] + dx / 2 - dy * bend, Math.max(-80, Math.min(80, from[1] + dy / 2 + dx * bend))];
    const points = Array.from({ length: 65 }, (_, i) => {
      const t = i / 64, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
      return [a * from[0] + b * mid[0] + c * (from[0] + dx), a * from[1] + b * mid[1] + c * to[1]];
    });
    return line(points, options);
  }

  // Beaucoup de points : regroupés avec leur nombre, ils se séparent en zoomant
  function clusters(points, { color = '#f4b942' } = {}) {
    const name = 'groupes-' + (count + 1), ids = [name + '-rond', name + '-nombre', name + '-point'];
    let popup;
    const open = e => map.getSource(name).getClusterExpansionZoom(e.features[0].properties.cluster_id)
      .then(zoom => map.easeTo({ center: e.features[0].geometry.coordinates, zoom }));
    const show = e => {
      if (popup) popup.remove();
      popup = new M.Popup().setLngLat(e.features[0].geometry.coordinates).setText(e.features[0].properties.name || 'Point').addTo(map);
    };
    const handle = keep(() => {
      if (popup) popup.remove();
      if (!map.getSource(name)) return;
      map.off('click', ids[0], open); map.off('click', ids[2], show);
      ids.forEach(id => map.removeLayer(id)); map.removeSource(name);
    });
    ready(() => {
      if (!items.has(handle.id)) return;
      map.addSource(name, { type: 'geojson', cluster: true, clusterRadius: 50, data: { type: 'FeatureCollection',
        features: points.map(p => ({ type: 'Feature', properties: { name: p.name || '' }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) } });
      map.addLayer({ id: ids[0], type: 'circle', source: name, filter: ['has', 'point_count'], paint: {
        'circle-color': color, 'circle-radius': ['step', ['get', 'point_count'], 16, 10, 22, 50, 28], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
      map.addLayer({ id: ids[1], type: 'symbol', source: name, filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': '#171a21' } });
      map.addLayer({ id: ids[2], type: 'circle', source: name, filter: ['!', ['has', 'point_count']], paint: {
        'circle-color': color, 'circle-radius': 7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
      map.on('click', ids[0], open); map.on('click', ids[2], show);
    });
    return handle;
  }

  // Suit le thème clair ou sombre de l'appareil
  function autoTheme({ light = 'jour', dark = 'tableau', onChange } = {}) {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { carte.setMood(media.matches ? dark : light); if (onChange) onChange(media.matches); };
    media.addEventListener('change', apply);
    apply();
    return keep(() => media.removeEventListener('change', apply));
  }

  return { marker, line, arc, clusters, autoTheme, clear() { [...items.keys()].forEach(id => { const undo = items.get(id); items.delete(id); undo(); }); } };
};
