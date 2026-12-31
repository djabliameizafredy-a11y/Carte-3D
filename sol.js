/* Sol et végétation d'après ESA WorldCover 2021 (10 m, CC BY 4.0), tuiles Terrascope (licence du code : MIT). */
window.Carte3D.sol = function (map) {
  const TILES = 'https://mapproxy.terrascope.be/mapproxy/wmts/esa-worldcover-map-10m-2021-v2_map/webmercator/';
  // [couleur d'origine de la classe, couleur naturelle affichée] ; null = transparent (eau et bâti déjà dessinés)
  const CLASSES = [
    [[0, 100, 0], [66, 122, 58]],        // arbres
    [[255, 187, 34], [132, 148, 82]],    // arbustes
    [[255, 255, 76], [152, 180, 100]],   // herbe
    [[240, 150, 255], [190, 184, 112]],  // cultures
    [[250, 0, 0], null],                 // bâti
    [[180, 180, 180], [214, 188, 142]],  // sol nu
    [[240, 240, 240], [238, 246, 251]],  // neige
    [[0, 100, 200], null],               // eau
    [[0, 150, 160], [111, 154, 128]],    // zone humide
    [[0, 207, 117], [50, 122, 90]],      // mangrove
    [[250, 230, 160], [200, 198, 160]]   // mousses
  ];
  const forests = new Map();   // tuiles de zoom 14 : où sont les arbres
  function recolor(px, key) {
    const trees = key ? new Uint8Array(px.length / 4) : null;
    for (let i = 0; i < px.length; i += 4) {
      let best = -1, gap = 900;
      for (let k = 0; k < CLASSES.length; k++) {
        const c = CLASSES[k][0], d = (px[i] - c[0]) ** 2 + (px[i + 1] - c[1]) ** 2 + (px[i + 2] - c[2]) ** 2;
        if (d < gap) { gap = d; best = k; }
      }
      const out = best < 0 || px[i + 3] === 0 ? null : CLASSES[best][1];
      if (!out) { px[i + 3] = 0; continue; }
      if (trees && (best === 0 || best === 9)) trees[i / 4] = 1;
      // Léger grain pour éviter les aplats
      const grain = 1 + (((i * 2654435761) >>> 24) / 255 - 0.5) * 0.14;
      px[i] = out[0] * grain; px[i + 1] = out[1] * grain; px[i + 2] = out[2] * grain;
    }
    if (trees) { if (forests.size > 40) forests.clear(); forests.set(key, trees); }
  }
  window.maplibregl.addProtocol('worldcover', async (params, abort) => {
    const [z, x, y] = params.url.replace('worldcover://', '').split('/');
    const r = await fetch(TILES + z + '/' + x + '/' + y + '.png', { signal: abort.signal });
    if (!r.ok) throw new Error('WorldCover HTTP ' + r.status);
    const picture = await createImageBitmap(await r.blob());
    const c = new OffscreenCanvas(picture.width, picture.height), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(picture, 0, 0);
    const image = g.getImageData(0, 0, c.width, c.height);
    recolor(image.data, z === '14' && c.width === 256 ? x + '/' + y : null);
    g.putImageData(image, 0, 0);
    return { data: c.transferToImageBitmap() };
  });
  // Y a-t-il des arbres à cet endroit ? (connu seulement là où les tuiles sont chargées)
  window.Carte3D.treeAt = (lng, lat) => {
    const n = 2 ** 14, s = Math.sin(lat * Math.PI / 180);
    const x = (lng + 180) / 360 * n, y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
    const tile = on && forests.get(Math.floor(x) + '/' + Math.floor(y));
    return !!tile && tile[Math.floor((y % 1) * 256) * 256 + Math.floor((x % 1) * 256)] === 1;
  };

  let on = true;
  function add() {
    if (map.getSource('worldcover')) return;
    map.addSource('worldcover', { type: 'raster', tiles: ['worldcover://{z}/{x}/{y}'], tileSize: 256, minzoom: 7, maxzoom: 14,
      attribution: '© <a href="https://esa-worldcover.org">ESA WorldCover</a> project 2021 / Contains modified Copernicus Sentinel data (2021)' });
    // Sous l'eau et les routes, au-dessus des aplats du fond
    const before = (map.getStyle().layers.find(l => /^water/.test(l['source-layer'] || '')) || {}).id;
    map.addLayer({ id: 'worldcover', type: 'raster', source: 'worldcover', minzoom: 8, paint: { 'raster-opacity': 0.85, 'raster-resampling': 'linear' } }, before);
  }
  function apply() {
    if (!map.getLayer('walls-a')) return;
    add();
    map.setLayoutProperty('worldcover', 'visibility', on ? 'visible' : 'none');
    map.setPaintProperty('worldcover', 'raster-brightness-max', window.Carte3D.dark ? 0.28 : 1);
  }
  if (map.getLayer('walls-a')) apply(); else map.once('load', apply);
  return { set(value) { on = !!value; apply(); }, refresh: apply, recolor };
};
