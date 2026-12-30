/* Données NASA pour Carte3D (licence MIT) : images GIBS et événements naturels EONET. */
window.Carte3D.nasa = function (map) {
  const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/';
  const CREDIT = 'Images : <a href="https://earthdata.nasa.gov/gibs">NASA GIBS (ESDIS)</a>';
  // Image de la veille (UTC) : celle du jour est encore incomplète
  const dayAgo = days => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  let date = dayAgo(1);
  const VIEWS = {
    satellite: { layer: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor', time: date, level: 9, ext: 'jpg',
      paint: { 'raster-saturation': 0.2, 'raster-contrast': 0.15 } },
    lumieres: { layer: 'VIIRS_Black_Marble', time: '2016-01-01', level: 8, ext: 'png',
      paint: { 'raster-contrast': 0.25, 'raster-brightness-min': 0.02, 'raster-saturation': 0.1 } }
  };

  const tiles = v => [GIBS + v.layer + '/default/' + v.time + '/GoogleMapsCompatible_Level' + v.level + '/{z}/{y}/{x}.' + v.ext];
  // Change le jour de l'image satellite : 1 = hier
  function setDay(days) {
    date = dayAgo(Math.min(30, Math.max(1, Math.round(days) || 1)));
    VIEWS.satellite.time = date;
    const source = map.getSource('nasa-satellite');
    if (source) source.setTiles(tiles(VIEWS.satellite));
    return 'Image satellite du ' + date + ' (NASA).';
  }
  function add(name) {
    const v = VIEWS[name], id = 'nasa-' + name;
    if (map.getSource(id)) return id;
    map.addSource(id, { type: 'raster', tileSize: 256, maxzoom: v.level, attribution: CREDIT,
      tiles: tiles(v) });
    // Sous les noms de lieux ; s'efface en approchant pour laisser place à la 3D
    const label = map.getStyle().layers.find(l => l.type === 'symbol');
    map.addLayer({ id, type: 'raster', source: id, maxzoom: 11, paint: Object.assign({ 'raster-fade-duration': 300,
      'raster-opacity': ['interpolate', ['linear'], ['zoom'], 7, 1, 10.5, 0] }, v.paint) }, label && label.id);
    return id;
  }
  function view(name) {
    Object.keys(VIEWS).forEach(n => { if (n !== name && map.getSource('nasa-' + n)) map.setLayoutProperty('nasa-' + n, 'visibility', 'none'); });
    if (!VIEWS[name]) return '';
    map.setLayoutProperty(add(name), 'visibility', 'visible');
    return name === 'satellite' ? 'Image satellite du ' + date + ' (NASA). Les zones noires ne sont pas éclairées ou pas couvertes.' : 'Lumières des villes en 2016 (NASA Black Marble).';
  }

  const KINDS = { wildfires: ['Incendie', '#ff6b35'], severeStorms: ['Tempête', '#38bdf8'], volcanoes: ['Volcan', '#ef4444'], seaLakeIce: ['Glace', '#e0f2fe'] };
  let popup, shown = false, request = 0;
  map.on('click', 'nasa-events', e => {
    const p = e.features[0].properties;
    if (popup) popup.remove();
    popup = new window.maplibregl.Popup().setLngLat(e.features[0].geometry.coordinates).setText(p.kind + ' : ' + p.title + ' (' + p.date + ')').addTo(map);
  });
  async function events(on) {
    shown = on; const mine = ++request;
    if (!on) {
      if (popup) popup.remove();
      if (map.getLayer('nasa-events')) map.setLayoutProperty('nasa-events', 'visibility', 'none');
      return '';
    }
    const r = await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=300');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    if (mine !== request || !shown) return '';
    const features = data.events.map(ev => {
      const last = ev.geometry[ev.geometry.length - 1], kind = KINDS[ev.categories[0].id] || ['Événement', '#facc15'];
      return last && last.type === 'Point' ? { type: 'Feature', geometry: { type: 'Point', coordinates: last.coordinates },
        properties: { title: ev.title, kind: kind[0], color: kind[1], date: last.date.slice(0, 10) } } : null;
    }).filter(Boolean);
    const geo = { type: 'FeatureCollection', features };
    if (map.getSource('nasa-events')) map.getSource('nasa-events').setData(geo);
    else {
      map.addSource('nasa-events', { type: 'geojson', data: geo, attribution: 'Événements : <a href="https://eonet.gsfc.nasa.gov/">NASA EONET</a>' });
      map.addLayer({ id: 'nasa-events', type: 'circle', source: 'nasa-events', paint: {
        'circle-color': ['get', 'color'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 5, 8, 10],
        'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5, 'circle-blur': 0.15 } });
    }
    map.setLayoutProperty('nasa-events', 'visibility', 'visible');
    return features.length + ' événements naturels en cours. Touchez un point.';
  }
  return { view, events, setDay, get date() { return date; } };
};
