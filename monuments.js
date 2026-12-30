/* Monuments 3D sur la carte (licence MIT). Ajoutez le vôtre : monuments.add({ name, lng, lat, file, heading }). */
(function () {
const BASE = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : null;
const LIST = [
  // Coordonnées : nœud OpenStreetMap 1709321768
  { name: 'Monument de l’Indépendance', lng: 1.21601, lat: 6.12996, file: 'monuments/independance-lome.glb', heading: 0, fountains: [[-5.2, 11], [5.2, 11]] },
  { name: 'Tour Eiffel', lng: 2.2945, lat: 48.8584, file: 'monuments/tour-eiffel.glb', heading: 45 },
  { name: 'Pyramides de Gizeh', lng: 31.1342, lat: 29.9792, file: 'monuments/pyramides-gizeh.glb', heading: 0 }
];
window.Carte3D.monuments = function (map) {
  const T = window.THREE, names = { type: 'FeatureCollection', features: [] };
  let count = 0;
  function label(def) {
    names.features.push({ type: 'Feature', properties: { name: def.name }, geometry: { type: 'Point', coordinates: [def.lng, def.lat] } });
    if (map.getSource('monuments')) return map.getSource('monuments').setData(names);
    map.addSource('monuments', { type: 'geojson', data: names });
    map.addLayer({ id: 'monuments-noms', type: 'symbol', source: 'monuments', minzoom: 13,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 14, 'text-offset': [0, 1.5] },
      paint: { 'text-color': '#ffe08a', 'text-halo-color': '#121418', 'text-halo-width': 1.5 } });
  }
  function add(def) {
    const scene = new T.Scene(), camera = new T.Camera();
    scene.add(new T.HemisphereLight(0xffffff, 0x555566, 0.85));
    const sun = new T.DirectionalLight(0xffffff, 0.7); sun.position.set(1, 2, 1.5); scene.add(sun);
    const url = BASE ? new URL(def.file, BASE).href : def.file;
    new T.GLTFLoader().load(url, gltf => {
      gltf.scene.traverse(o => {
        if (o.isMesh) o.material = new T.MeshPhongMaterial({ color: o.material.color.clone().convertLinearToSRGB() });
      });
      gltf.scene.rotation.y = -(def.heading || 0) * Math.PI / 180;
      scene.add(gltf.scene);
      map.triggerRepaint();
    }, undefined, () => console.warn('Carte3D : monument indisponible : ' + def.name));
    let renderer;
    map.addLayer({ id: 'monument-' + (count++), type: 'custom', renderingMode: '3d',
      onAdd(m, gl) { renderer = new T.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true }); renderer.autoClear = false; },
      render(gl, args) {
        if (map.getZoom() < 13) return;
        const at = { lng: def.lng, lat: def.lat };
        const ground = (map.queryTerrainElevation && map.queryTerrainElevation(at)) || 0;
        camera.projectionMatrix = new T.Matrix4().fromArray(args.defaultProjectionData.mainMatrix)
          .multiply(new T.Matrix4().fromArray(map.transform.getMatrixForModel(at, ground + 0.3)));
        renderer.resetState();
        renderer.render(scene, camera);
      }
    });
    label(def);
    // Jets d'eau : positions en mètres par rapport au monument (est, sud)
    (def.fountains || []).forEach(([x, z]) => (window.Carte3D.fountains = window.Carte3D.fountains || []).push(
      { lng: def.lng + x / (111320 * Math.cos(def.lat * Math.PI / 180)), lat: def.lat - z / 111320 }));
  }
  const start = () => { if (T && T.GLTFLoader) LIST.forEach(add); };
  if (map.getLayer('walls-a')) start(); else map.once('load', start);
  return { add, list: LIST };
};
})();
