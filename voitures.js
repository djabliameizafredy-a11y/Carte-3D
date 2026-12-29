/* Voitures 3D en three.js qui roulent sur les routes (licence MIT). Trafic simulé. */
const CARTE3D_MODELE = typeof document !== 'undefined' && document.currentScript ? new URL('voiture.glb', document.currentScript.src).href : 'voiture.glb';
window.Carte3D.voitures = function (map) {
  const T = window.THREE, scene = new T.Scene(), camera = new T.Camera(), cars = [];
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mat = color => new T.MeshPhongMaterial({ color, shininess: 90 });
  const glass = mat(0x18222f), black = mat(0x111111), front = new T.MeshBasicMaterial({ color: 0xfff1c0 }), back = new T.MeshBasicMaterial({ color: 0xff2a2a });
  // Silhouette de profil (mètres), extrudée sur la largeur
  function profile(points, width) {
    const shape = new T.Shape(points.map(p => new T.Vector2(p[0], p[1])));
    const g = new T.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 });
    g.translate(0, 0, -width / 2);
    return g;
  }
  const body = profile([[-2.1,0.35],[2.1,0.35],[2.15,0.8],[1.2,0.98],[-1.9,1.02],[-2.15,0.85]], 1.6);
  const cabin = profile([[-1.45,1],[0.9,1],[0.25,1.55],[-0.95,1.55]], 1.45);
  const top = new T.BoxGeometry(1.1, 0.08, 1.5), lamp = new T.BoxGeometry(0.08, 0.14, 0.35);
  const wheel = new T.CylinderGeometry(0.38, 0.38, 0.28, 16); wheel.rotateX(Math.PI / 2);
  const paints = [0xe63946, 0xf1f1f1, 0x1d8cf8, 0xffb703, 0x2a9d8f, 0x9aa0a6].map(mat);

  // Modèle Blender ; la forme simple reste en secours s'il ne charge pas
  let blender = null, size = 1;
  if (T.GLTFLoader) new T.GLTFLoader().load(CARTE3D_MODELE, gltf => {
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      const name = o.material.name, color = o.material.color.clone().convertLinearToSRGB();
      o.material = name === 'phare' || name === 'feu' ? new T.MeshBasicMaterial({ color }) : mat(color);
      o.material.name = name;
    });
    blender = gltf.scene;
    refresh();
  }, undefined, () => console.warn('Carte3D : modèle de voiture indisponible.'));

  function model(paint) {
    if (blender) {
      const car = blender.clone(true);
      car.traverse(o => { if (o.isMesh && o.material.name === 'paint') o.material = paint; });
      return car;
    }
    const car = new T.Group();
    const add = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); car.add(o); };
    add(body, paint, 0, 0, 0); add(cabin, glass, 0, 0, 0); add(top, paint, -0.35, 1.66, 0);
    for (const x of [-1.35, 1.35]) for (const z of [-0.85, 0.85]) add(wheel, black, x, 0.38, z);
    for (const z of [-0.55, 0.55]) { add(lamp, front, 2.27, 0.68, z); add(lamp, back, -2.27, 0.72, z); }
    return car;
  }
  scene.add(new T.HemisphereLight(0xffffff, 0x333344, 0.9));
  const sun = new T.DirectionalLight(0xffffff, 0.8); sun.position.set(1, 2, 1); scene.add(sun);

  let origin = null, renderer, last = 0;
  function refresh() {
    cars.splice(0).forEach(c => scene.remove(c.mesh));
    if (map.getZoom() < 15) return;
    origin = map.getCenter();
    const kx = 111320 * Math.cos(origin.lat * Math.PI / 180), ky = 111320;
    const roads = [], seen = new Set();
    map.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation' }).forEach(f => {
      if (!/^(motorway|trunk|primary|secondary|tertiary|minor)$/.test(f.properties.class)) return;
      const g = f.geometry;
      (g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []).forEach(line => {
        const points = line.map(([lng, lat]) => ({ x: (lng - origin.lng) * kx, z: (origin.lat - lat) * ky }));
        const steps = []; let length = 0;
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.z - a.z);
          if (l > 0.5) { steps.push({ a, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, l, start: length }); length += l; }
        }
        const key = Math.round(points[0].x / 5) + ':' + Math.round(points[0].z / 5) + ':' + Math.round(length / 5);
        if (length > 40 && Math.hypot(points[0].x, points[0].z) < 450 && !seen.has(key)) { seen.add(key); roads.push({ steps, length }); }
      });
    });
    roads.sort((a, b) => b.length - a.length).slice(0, 35).forEach((road, i) => {
      const mesh = model(paints[i % paints.length]);
      scene.add(mesh);
      cars.push({ road, mesh, d: (i * 37) % road.length, speed: 6 + (i % 5) * 1.5, way: i % 2 ? 1 : -1 });
    });
    map.triggerRepaint();
  }
  function move(c, dt) {
    c.d = (c.d + c.way * c.speed * dt + c.road.length) % c.road.length;
    const s = c.road.steps.find(s => c.d <= s.start + s.l) || c.road.steps[0];
    const t = c.d - s.start, dx = s.dx * c.way, dz = s.dz * c.way;
    // Circulation à droite : décalage de 2,5 m
    c.mesh.position.set(s.a.x + s.dx * t - dz * 1.6 * size, 0, s.a.z + s.dz * t + dx * 1.6 * size);
    c.mesh.scale.setScalar(size);
    c.mesh.rotation.y = Math.atan2(-dz, dx);
  }
  map.addLayer({
    id: 'cars', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) {
      renderer = new T.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(gl, args) {
      const now = performance.now(), dt = calm ? 0 : Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!cars.length || map.getZoom() < 15) return;
      size = Math.min(1.8, Math.max(1, Math.pow(2, 18 - map.getZoom())));
      cars.forEach(c => move(c, dt));
      camera.projectionMatrix = new T.Matrix4().fromArray(args.defaultProjectionData.mainMatrix)
        .multiply(new T.Matrix4().fromArray(map.transform.getMatrixForModel(origin, 0.3)));
      renderer.resetState();
      renderer.render(scene, camera);
      if (!calm) map.triggerRepaint();
    }
  });
  return { refresh, cars };
};
