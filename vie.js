/* La ville vivante, partout dans le monde (licence MIT). Tout est simulé à partir des rails, pistes, rues et bâtiments de la carte. */
(function () {
const BASE = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : null;
// Pays où l'on roule à gauche : rectangles approximatifs [ouest, sud, est, nord]
const LEFT = [[-11, 49.9, 1.8, 61], [129, 30, 146, 46], [68, 6, 89, 30], [112, -44, 154, -10], [166, -48, 179, -34],
  [16, -35, 41, -18], [29.6, -11, 41, 4], [98, 1, 119.5, 20], [95, -11, 141, 1]];
window.Carte3D.vie = function (map, options = {}) {
  const T = window.THREE, scene = new T.Scene(), camera = new T.Camera();
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const types = {}, COLORS = [0xe63946, 0xf1f1f1, 0x1d8cf8, 0xffb703, 0x2a9d8f, 0x9aa0a6, 0x8e5bd6, 0xf77f00].map(c => new T.Color(c));
  const CAPS = { voiture: 40, moto: 40, bus: 12, wagon: 60, avion: 16, personne: 420, femme: 420, goutte: 700, fumee: 160, bassin: 8, cheminee: 10, arbre: 350, palmier: 200, lampadaire: 120, toit: 300, pignon: 450, cocotier: 260, zebra: 1600, poteau: 90, tete: 90, lampe: 90 };
  const LIGHTS = [0xff3030, 0xffb000, 0x22e06a].map(c => new T.Color(c));
  const WIDTHS = { motorway: 14, trunk: 11, primary: 9.5, secondary: 8.5, tertiary: 7, minor: 5 };
  let strollers = [], fountains = [], chimneys = [], lights = [], junctions = [], crossers = [], previous = 0;
  const travelled = new Map();   // position des véhicules, conservée d'un rafraîchissement à l'autre
  // Cycle de 12 s : 2 = vert, 1 = orange, 0 = rouge ; les deux axes alternent
  const clock = (time, group) => (time + group * 6) % 12;
  const signal = (time, group) => { const t = clock(time, group); return t < 5 ? 2 : t < 6 ? 1 : 0; };
  // Distances, le long d'une rue, où un véhicule doit s'arrêter
  function stopLines(m) {
    const out = [];
    junctions.forEach(n => m.path.steps.some(s => {
      const t = Math.max(0, Math.min(s.l, (n.x - s.a.x) * s.dx + (n.z - s.a.z) * s.dz));
      if (Math.hypot(n.x - s.a.x - s.dx * t, n.z - s.a.z - s.dz * t) > 5) return false;
      out.push({ d: s.start + t - m.way * n.stop, group: Math.abs(s.dx) > Math.abs(s.dz) ? 0 : 1 });
      return true;
    }));
    return out;
  }
  // Avance un véhicule : arrêt au rouge et derrière le véhicule précédent
  function drive(m, time, dt) {
    const L = m.path.length, key = m.type + ':' + m.path.seed + ':' + m.tint;
    let d = travelled.has(key) ? travelled.get(key) : ((m.path.seed % 997) + m.tint * 13) % L;
    let step = m.speed * dt;
    (m.stops || (m.stops = stopLines(m))).forEach(s => {
      const ahead = (s.d - d) * m.way;
      if (ahead > -0.5 && ahead < step + 1.5 && signal(time, s.group) !== 2) step = Math.min(step, Math.max(0, ahead));
    });
    movers.forEach(o => {
      if (o === m || o.path !== m.path || o.way !== m.way || o.d === undefined) return;
      const gap = (o.d - d) * m.way;
      if (gap > 0 && gap < 7) step = 0;
    });
    d = (d + m.way * step + L) % L;
    travelled.set(key, d); m.d = d;
    return d;
  }
  const ROOFS = [0xb5523b, 0x8f3f2f, 0x9aa3ab, 0x4f6d8c, 0x9c6b43, 0x6e7378].map(c => new T.Color(c));
  const dummy = new T.Object3D();
  const colored = (mesh, cap) => { mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); };
  scene.add(new T.HemisphereLight(0xffffff, 0x333344, 0.9));
  const sun = new T.DirectionalLight(0xffffff, 0.8); sun.position.set(1, 2, 1); scene.add(sun);
  let hand = 1, pending = 0, origin = null, renderer, movers = [], kx = 1, base = 0;
  // Altitude du sol sous chaque objet, par rapport au centre
  const heights = new Map();
  const elevation = p => (map.queryTerrainElevation ? map.queryTerrainElevation(p) : 0) || 0;
  function ground(x, z) {
    const key = Math.round(x / 8) + ':' + Math.round(z / 8);
    if (!heights.has(key)) heights.set(key, elevation({ lng: origin.lng + x / kx, lat: origin.lat - z / 111320 }) - base);
    return heights.get(key);
  }

  // Un InstancedMesh par pièce : des centaines d'objets pour quelques appels de dessin
  function register(name, root) {
    root.updateMatrixWorld(true);
    const meshes = [];
    root.traverse(o => {
      if (!o.isMesh) return;
      const m = o.material.name, color = m === 'paint' ? new T.Color(0xffffff) : o.material.color.clone().convertLinearToSRGB();
      const material = m === 'phare' || m === 'feu' ? new T.MeshBasicMaterial({ color }) : new T.MeshPhongMaterial({ color });
      // La position de chaque pièce (roues, jantes) est intégrée à sa géométrie
      const mesh = new T.InstancedMesh(o.geometry.clone().applyMatrix4(o.matrixWorld), material, CAPS[name]);
      mesh.count = 0; mesh.frustumCulled = false; mesh.userData.tint = m === 'paint';
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if (mesh.userData.tint) colored(mesh, CAPS[name]);
      scene.add(mesh); meshes.push(mesh);
    });
    types[name] = meshes;
  }
  const GROUPS = { voiture: 'trafic', moto: 'trafic', bus: 'trafic', wagon: 'trafic', avion: 'trafic', personne: 'pietons', femme: 'pietons',
    arbre: 'arbres', palmier: 'arbres', cocotier: 'arbres', goutte: 'ambiance', fumee: 'ambiance', bassin: 'ambiance', cheminee: 'ambiance' };
  const show = options.show || {};
  function place(name, x, z, angle, size, y, tint) {
    // Des passants variés : femmes, hommes et quelques enfants
    if (name === 'personne') {
      if (tint % 5 < 2 && types.femme) name = 'femme';
      if (tint % 7 === 3) size *= 0.7;
    }
    const meshes = types[name], group = GROUPS[name];
    if (!meshes || (group && show[group] === false)) return;
    // Mode léger : trois fois moins d'objets mobiles et de décor
    if (meshes[0].count >= (show.leger && group ? Math.ceil(CAPS[name] / 3) : CAPS[name])) return;
    dummy.position.set(x, (y || 0) + ground(x, z), z); dummy.rotation.set(0, angle, 0); Array.isArray(size) ? dummy.scale.set(...size) : dummy.scale.setScalar(size); dummy.updateMatrix();
    meshes.forEach(m => {
      m.setMatrixAt(m.count, dummy.matrix);
      if (m.userData.tint) {
        const palette = name === 'pignon' ? ROOFS : name === 'lampe' ? LIGHTS : COLORS;
        m.setColorAt(m.count, palette[tint % palette.length]);
      }
      m.count++;
    });
  }
  const clear = names => names.forEach(n => (types[n] || []).forEach(m => { m.count = 0; }));
  const upload = names => names.forEach(n => (types[n] || []).forEach(m => {
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }));
  // Toit à deux pans : 1 m x 1 m x 1 m, mis à la taille de chaque maison
  (function () {
    const a = [-0.5,0,-0.5], b = [0.5,0,-0.5], c = [0.5,0,0.5], d = [-0.5,0,0.5], e = [-0.5,1,0], f = [0.5,1,0];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([a,e,f, a,f,b, d,c,f, d,f,e, a,d,e, b,f,c].flat(), 3));
    const shades = [1, 1, 0.78, 0.78, 0.62, 0.62];
    g.setAttribute('color', new T.Float32BufferAttribute(shades.flatMap(k => [k, k, k, k, k, k, k, k, k]), 3));
    const mesh = new T.InstancedMesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), CAPS.pignon);
    mesh.count = 0; mesh.frustumCulled = false; mesh.userData.tint = true;
    colored(mesh, CAPS.pignon);
    scene.add(mesh); types.pignon = [mesh];
  })();
  // Marquages et feux : formes simples créées ici
  function shape(name, geometry, color, tint) {
    const mesh = new T.InstancedMesh(geometry, new T.MeshBasicMaterial({ color }), CAPS[name]);
    mesh.count = 0; mesh.frustumCulled = false; mesh.userData.tint = !!tint;
    if (tint) colored(mesh, CAPS[name]);
    scene.add(mesh); types[name] = [mesh];
  }
  shape('zebra', new T.BoxGeometry(3, 0.04, 0.5), 0xd9dde3);
  shape('poteau', new T.BoxGeometry(0.16, 4, 0.16).translate(0, 2, 0), 0x4b515c);
  shape('tete', new T.BoxGeometry(0.34, 1.15, 0.34).translate(0, 4.5, 0), 0x14161a);
  shape('lampe', new T.SphereGeometry(0.22, 8, 6), 0xffffff, true);

  shape('bassin', new T.CylinderGeometry(2.4, 2.6, 0.5, 24).translate(0, 0.25, 0), 0x8fa9bd);
  shape('cheminee', new T.CylinderGeometry(0.5, 0.7, 5, 10).translate(0, 2.5, 0), 0x8a5a4a);
  shape('goutte', new T.SphereGeometry(0.11, 5, 4), 0xcfeaff);
  shape('fumee', new T.SphereGeometry(1, 8, 6), 0xc3c7ce);
  Object.assign(types.fumee[0].material, { transparent: true, opacity: 0.28, depthWrite: false });

  // Passants libres : ils vont d'un point à un autre à l'intérieur d'une place ou d'une plage
  function stroll(ring, count) {
    const xs = ring.map(p => p.x), zs = ring.map(p => p.z), spots = [];
    const x0 = Math.max(-380, Math.min(...xs)), x1 = Math.min(380, Math.max(...xs)), z0 = Math.max(-380, Math.min(...zs)), z1 = Math.min(380, Math.max(...zs));
    for (let x = x0; x <= x1 && spots.length < 300; x += 6) for (let z = z0; z <= z1; z += 6) {
      const h = hash(x, z), px = x + h % 4, pz = z + h % 3;
      if (inside(px, pz, ring)) spots.push({ x: px, z: pz });
    }
    if (spots.length < 2) return;
    for (let i = 0; i < count && strollers.length < 80; i++) {
      const start = spots[(i * 37) % spots.length];
      strollers.push({ spots, x: start.x, z: start.z, to: null, turn: i * 7 + 1, speed: 0.8 + (i % 5) * 0.15, tint: i });
    }
  }
  function walkStroller(s, dt) {
    if (!s.to) {
      // Prochain but : un point proche (moins de 25 m)
      for (let k = 0; k < 8 && !s.to; k++) {
        const c = s.spots[(s.turn++ * 53 + k * 17) % s.spots.length], d = Math.hypot(c.x - s.x, c.z - s.z);
        if (d > 2 && d < 25) s.to = c;
      }
      if (!s.to) return;
    }
    const dx = s.to.x - s.x, dz = s.to.z - s.z, d = Math.hypot(dx, dz), step = s.speed * dt;
    s.angle = Math.atan2(-dz, dx);
    if (d <= step) s.to = null; else { s.x += dx / d * step; s.z += dz / d * step; }
  }
  const centre = ring => ring.reduce((s, p) => ({ x: s.x + p.x / ring.length, z: s.z + p.z / ring.length }), { x: 0, z: 0 });
  function ambience(roads) {
    // Places piétonnes et plages : des passants, et une fontaine sur les places
    roads.filter(f => f.properties.class === 'pedestrian').forEach(f => rings(f).forEach(r => {
      const ring = r.map(local), c = centre(ring);
      stroll(ring, 12);
      if (fountains.length < 4 && Math.hypot(c.x, c.z) < 350 && inside(c.x, c.z, ring) && !fountains.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 30)) {
        fountains.push(c); place('bassin', c.x, c.z, 0, 1, 0, 0);
      }
    }));
    query('landcover').filter(f => f.properties.subclass === 'beach').forEach(f => rings(f).forEach(r => stroll(r.map(local), 25)));
    // Fontaines des bassins de monuments
    (window.Carte3D.fountains || []).forEach(p => {
      const c = local([p.lng, p.lat]);
      if (Math.hypot(c.x, c.z) < 400) fountains.push(c);
    });
    // Fumée des cheminées dans les zones industrielles
    const zones = query('landuse').filter(f => f.properties.class === 'industrial').flatMap(rings).map(r => r.map(local));
    if (zones.length) query('building').forEach(f => rings(f).forEach(r => {
      const c = centre(r.map(local));
      if (chimneys.length >= 8 || Math.hypot(c.x, c.z) > 350 || !zones.some(z => inside(c.x, c.z, z)) || chimneys.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 50)) return;
      const y = f.properties.render_height ?? 6;
      chimneys.push({ x: c.x, z: c.z, y });
      place('cheminee', c.x, c.z, 0, 1, y, 0);
    }));
  }
  // Un carrefour : un point d'où partent au moins trois rues
  function crossings(roads) {
    const nodes = new Map();
    roads.forEach(f => {
      const width = WIDTHS[f.properties.class];
      if (!width) return;
      lines(f).forEach(line => {
        const p = line.map(local);
        p.forEach((a, i) => [p[i - 1], p[i + 1]].forEach(b => {
          if (!b || Math.hypot(a.x, a.z) > 300) return;
          const length = Math.hypot(b.x - a.x, b.z - a.z);
          if (length < 4) return;
          const key = Math.round(a.x / 2) + ':' + Math.round(a.z / 2);
          if (!nodes.has(key)) nodes.set(key, { x: a.x, z: a.z, arms: [] });
          const arm = { dx: (b.x - a.x) / length, dz: (b.z - a.z) / length, width, length }, arms = nodes.get(key).arms;
          if (!arms.some(o => o.dx * arm.dx + o.dz * arm.dz > 0.94)) arms.push(arm);
        }));
      });
    });
    const done = [];
    [...nodes.values()].filter(n => n.arms.length >= 3).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).forEach(n => {
      if (done.length >= 25 || done.some(o => Math.hypot(o.x - n.x, o.z - n.z) < 35)) return;
      done.push(n);
      const widest = Math.max(...n.arms.map(a => a.width)), signals = widest >= 7;
      n.arms.forEach(arm => {
        const d = widest / 2 + 3, angle = Math.atan2(-arm.dz, arm.dx);
        if (arm.length < d + 2) return;
        const x = n.x + arm.dx * d, z = n.z + arm.dz * d;
        for (let k = -arm.width / 2 + 0.7; k <= arm.width / 2 - 0.5; k += 1.1) place('zebra', x - arm.dz * k, z + arm.dx * k, angle, 1, -0.15, 0);
        if (!signals) return;
        if (!junctions.includes(n)) { n.stop = widest / 2 + 5; junctions.push(n); }
        crossers.push({ x, z, nx: -arm.dz, nz: arm.dx, half: arm.width / 2 + 1, group: Math.abs(arm.dx) > Math.abs(arm.dz) ? 0 : 1 });
        // Feu à droite (ou à gauche) du conducteur qui arrive
        const side = (arm.width / 2 + 1.2) * hand, px = x + arm.dz * side + arm.dx * 2, pz = z - arm.dx * side + arm.dz * 2;
        place('poteau', px, pz, angle, 1, 0, 0); place('tete', px, pz, angle, 1, 0, 0);
        lights.push({ x: px + arm.dx * 0.2, z: pz + arm.dz * 0.2, group: Math.abs(arm.dx) > Math.abs(arm.dz) ? 0 : 1 });
      });
    });
  }
  const MOVING = ['voiture', 'moto', 'bus', 'wagon', 'avion', 'personne', 'femme', 'lampe', 'goutte', 'fumee'], STILL = ['bassin', 'cheminee', 'arbre', 'palmier', 'cocotier', 'lampadaire', 'toit', 'pignon', 'zebra', 'poteau', 'tete'];
  let still = [];   // personnes et avions à l'arrêt

  const local = ([lng, lat]) => ({ x: (lng - origin.lng) * kx, z: (origin.lat - lat) * 111320 });
  const query = sourceLayer => map.querySourceFeatures('openmaptiles', { sourceLayer });
  const lines = f => f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
  const rings = f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map(p => p[0]) : [];
  const points = f => f.geometry.type === 'Point' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPoint' ? f.geometry.coordinates : [];
  const hash = (x, z) => Math.floor(Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453));
  let asphalt = [];   // morceaux de chaussée autour du centre
  const onRoad = (x, z, margin) => asphalt.some(s => {
    const t = Math.max(0, Math.min(s.l, (x - s.a.x) * s.dx + (z - s.a.z) * s.dz));
    return Math.hypot(x - s.a.x - s.dx * t, z - s.a.z - s.dz * t) < s.half + margin;
  });
  function mapRoads(roads) {
    asphalt = [];
    roads.forEach(f => {
      const width = WIDTHS[f.properties.class];
      if (width) paths([f], 600, 1).forEach(p => p.steps.forEach(s => asphalt.push({ ...s, half: width / 2 })));
    });
  }

  function paths(features, radius, minLength) {
    const out = [], seen = new Set();
    features.forEach(f => lines(f).forEach(line => {
      const p = line.map(local), steps = []; let length = 0;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i], l = Math.hypot(b.x - a.x, b.z - a.z);
        if (l > 0.5) { steps.push({ a, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, l, start: length }); length += l; }
      }
      const key = Math.round(p[0].x / 6) + ':' + Math.round(p[0].z / 6) + ':' + Math.round(length / 6);
      if (length >= minLength && Math.hypot(p[0].x, p[0].z) < radius && !seen.has(key)) { seen.add(key); out.push({ steps, length, seed: hash(p[0].x, p[0].z) }); }
    }));
    return out.sort((a, b) => b.length - a.length);
  }
  function at(path, d) {
    const s = path.steps.find(s => d <= s.start + s.l) || path.steps[path.steps.length - 1], t = d - s.start;
    return { x: s.a.x + s.dx * t, z: s.a.z + s.dz * t, dx: s.dx, dz: s.dz };
  }
  function inside(x, z, ring) {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) hit = !hit;
    }
    return hit;
  }
  function add(list, type, count, speed, side, extra) {
    list.slice(0, count).forEach((path, i) => movers.push(Object.assign(
      { type, path, speed: speed * (0.8 + (path.seed % 5) / 10), side, way: path.seed % 2 ? 1 : -1, tint: path.seed + i }, extra)));
  }

  function refresh() {
    movers = []; still = []; lights = []; strollers = []; fountains = []; chimneys = []; junctions = []; crossers = [];
    if (travelled.size > 600) travelled.clear(); clear(MOVING.concat(STILL));
    const zoom = map.getZoom();
    if (zoom >= 13) {
      origin = map.getCenter(); kx = 111320 * Math.cos(origin.lat * Math.PI / 180);
      heights.clear(); base = elevation(origin);
      hand = LEFT.some(([w, s, e, n]) => origin.lng >= w && origin.lng <= e && origin.lat >= s && origin.lat <= n) ? -1 : 1;
      const roads = query('transportation').filter(f => f.properties.brunnel !== 'tunnel');
      const of = re => roads.filter(f => re.test(f.properties.class));
      mapRoads(roads);
      // Aéroports : avions au roulage et aux portes
      const aero = query('aeroway');
      add(paths(aero.filter(f => /runway|taxiway/.test(f.properties.class)), 2500, 120), 'avion', 6, 9, 0);
      const gates = new Set();
      aero.filter(f => f.properties.class === 'gate').forEach(f => points(f).forEach(c => {
        const p = local(c), key = Math.round(p.x / 40) + ':' + Math.round(p.z / 40);
        if (gates.size < 10 && !gates.has(key) && Math.hypot(p.x, p.z) < 2500) { gates.add(key); still.push(['avion', p.x, p.z, hash(p.x, p.z) % 6, 1, 0, gates.size]); }
      }));
      // Trains : des rames de 5 wagons sur les voies ferrées
      const trains = [];
      paths(of(/^rail$/), 1200, 130).forEach(path => {
        const start = path.steps[0].a;
        if (trains.length < 3 && trains.every(t => Math.hypot(t.x - start.x, t.z - start.z) > 180)) trains.push(Object.assign({ path }, start));
      });
      trains.forEach(({ path }) => {
        for (let k = 0; k < 5; k++) movers.push({ type: 'wagon', path, speed: 12, side: 0, way: 1, tint: k, lag: k * 21 });
      });
      if (zoom >= 15) {
        const big = paths(of(/^(motorway|trunk|primary|secondary)$/), 500, 60), small = paths(of(/^(tertiary|minor)$/), 450, 40);
        add(big, 'bus', 8, 7, 2.2);
        add(big.slice(8).concat(small), 'voiture', 30, 9, 1.4);
        add(small.slice().reverse(), 'moto', 30, 8, 0.9);
        // Piétons : trottoirs et chemins, puis regroupements
        const walk = paths(of(/^(path|pedestrian)$/), 400, 15);
        walk.concat(small).slice(0, 80).forEach((path, i) => {
          for (let k = 0; k < 2; k++) movers.push({ type: 'personne', path, speed: 1.2, side: i < walk.length ? (k ? 0.8 : -0.8) : (k ? 5 : -5), way: k ? 1 : -1, tint: i + k, lag: k * 17 });
        });
        const spots = query('poi').filter(f => /^(bus|railway|school|college|grocery|shop|stadium|place_of_worship)$/.test(f.properties.class)).flatMap(points)
          .concat(roads.filter(f => f.properties.class === 'pedestrian').flatMap(f => rings(f).map(r => r[0])))
          .map(local).filter(p => Math.hypot(p.x, p.z) < 350);
        spots.slice(0, 20).forEach(p => {
          for (let k = 0; k < 7; k++) {
            const h = hash(p.x + k * 31, p.z - k * 17), a = h % 628 / 100, r = 1 + h % 50 / 10;
            const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
            if (!onRoad(x, z, 0.5)) still.push(['personne', x, z, h % 628 / 100, 1.15, 0, h]);
          }
        });
        big.slice(0, 20).forEach(path => {
          for (let d = 10; d < path.length; d += 38) { const p = at(path, d); place('lampadaire', p.x - p.dz * 6, p.z + p.dx * 6, Math.atan2(-p.dx, -p.dz), 1, 0, 0); }
        });
        crossings(roads);
        ambience(roads);
        // Cocotiers sur les plages tropicales
        if (options.trees !== false && Math.abs(origin.lat) < 28) {
          const seen = new Set();
          query('landcover').filter(f => f.properties.subclass === 'beach').forEach(f => rings(f).forEach(r => {
            const ring = r.map(local);
            for (let x = -420; x <= 420; x += 11) for (let z = -420; z <= 420; z += 11) {
              const h = hash(x, z), ox = x + h % 7 - 3, oz = z + h % 5 - 2, key = x + ':' + z;
              if (h % 3 && !seen.has(key) && inside(ox, oz, ring) && !onRoad(ox, oz, 1)) { seen.add(key); place('cocotier', ox, oz, h % 6, 0.8 + h % 4 / 10, 0, 0); }
            }
          }));
        }
        // Arbres : palmiers sous les tropiques, feuillus ailleurs
        if (options.trees !== false) {
          const tree = Math.abs(origin.lat) < 26 ? 'palmier' : 'arbre', used = new Set();
          const plant = (x, z) => {
            const key = Math.round(x / 10) + ':' + Math.round(z / 10);
            if (used.has(key) || Math.hypot(x, z) > 420 || onRoad(x, z, 1.5)) return;
            used.add(key); const h = hash(x, z);
            place(h % 4 ? tree : 'arbre', x, z, h % 6, 0.8 + h % 5 / 10, 0, 0);
          };
          [...query('park'), ...query('landcover').filter(f => /wood|grass/.test(f.properties.class))].forEach(f => rings(f).forEach(r => {
            const ring = r.map(local);
            for (let x = -420; x <= 420; x += 17) for (let z = -420; z <= 420; z += 17) {
              const ox = x + hash(x, z) % 9 - 4;
              if (inside(ox, z, ring)) plant(ox, z);
            }
          }));
          // Zones boisées vues par satellite (ESA WorldCover), même absentes d'OpenStreetMap
          if (window.Carte3D.treeAt) for (let x = -420; x <= 420; x += 13) for (let z = -420; z <= 420; z += 13) {
            const ox = x + hash(x, z) % 9 - 4, oz = z + hash(z, x) % 9 - 4;
            if (window.Carte3D.treeAt(origin.lng + ox / kx, origin.lat - oz / 111320)) plant(ox, oz);
          }
          small.forEach(path => { for (let d = 14; d < path.length; d += 33) { const p = at(path, d); plant(p.x + p.dz * 7, p.z - p.dx * 7); } });
        }
      }
      // Toits des bâtiments : cuves, climatiseurs, panneaux solaires
      if (zoom >= 16) {
        const roofs = new Set();
        query('building').forEach(f => rings(f).forEach(r => {
          if (f.properties.hide_3d) return;
          const ring = r.slice(1).map(local), n = ring.length;
          if (n < 3) return;
          const c = ring.reduce((s, p) => ({ x: s.x + p.x / n, z: s.z + p.z / n }), { x: 0, z: 0 });
          const area = Math.abs(ring.reduce((s, p, i) => { const q = ring[(i + 1) % n]; return s + p.x * q.z - q.x * p.z; }, 0) / 2);
          const key = Math.round(c.x / 4) + ':' + Math.round(c.z / 4);
          if (area < 25 || Math.hypot(c.x, c.z) > 300 || roofs.has(key) || !inside(c.x, c.z, ring)) return;
          roofs.add(key);
          const height = f.properties.render_height ?? 6;
          // Orientation selon le plus long mur, puis rectangle englobant
          let longest = 0, ux = 1, uz = 0;
          ring.forEach((p, i) => { const q = ring[(i + 1) % n], l = Math.hypot(q.x - p.x, q.z - p.z); if (l > longest) { longest = l; ux = (q.x - p.x) / l; uz = (q.z - p.z) / l; } });
          const us = ring.map(p => p.x * ux + p.z * uz), vs = ring.map(p => p.z * ux - p.x * uz);
          const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), wide = v1 - v0;
          if (height <= 9 && area <= 260 && area / ((u1 - u0) * wide) > 0.82) {
            const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
            place('pignon', um * ux - vm * uz, um * uz + vm * ux, -Math.atan2(uz, ux), [u1 - u0 + 0.4, Math.min(3, wide * 0.32), wide + 0.4], height + 0.6, hash(c.x, c.z));
            return;
          }
          if (area < 90) return;
          place('toit', c.x, c.z, -Math.atan2(ring[1].z - ring[0].z, ring[1].x - ring[0].x), Math.min(1.4, Math.sqrt(area) / 11), height + 0.6, 0);
        }));
      }
    }
    upload(STILL);
    map.triggerRepaint();
  }
  function animate(time) {
    clear(MOVING);
    const zoom = map.getZoom(), size = Math.min(1.6, Math.max(1, Math.pow(2, 17.5 - zoom)));
    const dt = Math.max(0, Math.min(0.2, time - previous));
    previous = time;
    lights.forEach(l => {
      const state = signal(time, l.group);
      place('lampe', l.x, l.z, 0, 1, 4.87 - state * 0.37, state);
    });
    // Les piétons traversent quand les véhicules de cette branche sont au rouge, sinon ils attendent
    if (zoom >= 15.5) crossers.forEach((c, i) => {
      const t = clock(time, c.group);
      for (let k = 0; k < 3; k++) {
        const progress = Math.max(0, Math.min(1, (t - 6.2 - k * 0.3) / 4.8));
        const way = (i + k) % 2 ? 1 : -1, across = way * (progress * 2 - 1) * c.half, along = (k - 1) * 0.9;
        place('personne', c.x + c.nx * across + c.nz * along, c.z + c.nz * across - c.nx * along, Math.atan2(-c.nz * way, c.nx * way), size,
          progress > 0 && progress < 1 ? Math.abs(Math.sin(time * 7 + k)) * 0.08 : 0, i * 3 + k);
      }
    });
    if (zoom >= 15.5) strollers.forEach(s => {
      walkStroller(s, dt);
      place('personne', s.x, s.z, s.angle || 0, size, s.to && dt ? Math.abs(Math.sin(time * 6 + s.tint)) * 0.08 : 0, s.tint);
    });
    fountains.forEach(f => {
      for (let i = 0; i < 90; i++) {
        const phase = (time * 0.8 + i / 90) % 1, a = i * 2.4, r = phase * (1 + (i % 3) * 0.4);
        place('goutte', f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, 0, 1, 0.5 + 12 * phase * (1 - phase), 0);
      }
    });
    chimneys.forEach(c => {
      for (let i = 0; i < 14; i++) {
        const phase = (time * 0.09 + i / 14) % 1;
        place('fumee', c.x + phase * 7 + Math.sin(i * 3) * phase, c.z + phase * 3, 0, 0.5 + phase * 2.4, c.y + 5 + phase * 16, 0);
      }
    });
    still.forEach(s => { if (s[0] === 'avion' || zoom >= 15.5) place(...s); });
    movers.forEach(m => {
      if (zoom < 15 && m.type !== 'avion' && m.type !== 'wagon') return;
      const L = m.path.length;
      let d;
      if (/^(voiture|moto|bus)$/.test(m.type)) d = drive(m, time, dt);
      else {
        d = (m.path.seed % 997 + m.way * m.speed * time - (m.lag || 0) * m.way) % L;
        if (d < 0) d += L;
      }
      const p = at(m.path, d), dx = p.dx * m.way, dz = p.dz * m.way, big = m.type === 'avion' || m.type === 'wagon';
      const s = big ? 1 : size, bob = m.type === 'personne' ? Math.abs(Math.sin(time * 7 + m.tint)) * 0.08 : 0;
      // Décalage à droite ou à gauche du sens de marche, selon le pays
      const side = m.side * s * (m.type === 'personne' ? 1 : hand);
      place(m.type, p.x - dz * side, p.z + dx * side, Math.atan2(-dz, dx), s, bob, m.tint);
    });
    upload(MOVING);
  }

  const url = name => BASE ? new URL(name, BASE).href : name;
  if (T.GLTFLoader) {
    const loader = new T.GLTFLoader(), fail = () => console.warn('Carte3D : modèles 3D indisponibles.');
    if (window.MeshoptDecoder) loader.setMeshoptDecoder(window.MeshoptDecoder);
    loader.load(url('voiture.glb'), g => { register('voiture', g.scene); refresh(); }, undefined, fail);
    loader.load(url('objets.glb'), g => { g.scene.children.forEach(o => register(o.name, o)); refresh(); }, undefined, fail);
  }
  map.addLayer({
    id: 'vie', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) { renderer = new T.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true }); renderer.autoClear = false; },
    render(gl, args) {
      if (!origin || map.getZoom() < 13) return;
      animate(calm ? 0 : performance.now() / 1000);
      camera.projectionMatrix = new T.Matrix4().fromArray(args.defaultProjectionData.mainMatrix)
        .multiply(new T.Matrix4().fromArray(map.transform.getMatrixForModel(origin, base + 0.3)));
      if (types.pignon) types.pignon[0].material.color.setScalar(window.Carte3D.dark ? 0.4 : 1);
      renderer.resetState();
      renderer.render(scene, camera);
      if (!calm && (movers.length || lights.length || strollers.length || fountains.length || chimneys.length) && !pending) pending = setTimeout(() => { pending = 0; map.triggerRepaint(); }, show.leger ? 66 : 33);
    }
  });
  return { refresh, register, types, movers: () => movers };
};
})();
