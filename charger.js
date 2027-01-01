/* Charge Carte3D et ses dépendances dans le bon ordre (licence MIT).
   await Carte3DCharger();  puis  Carte3D.create({ container: 'map' }) */
(function () {
  const base = document.currentScript.src;
  const npm = 'https://cdn.jsdelivr.net/npm/';
  window.Carte3DCharger = function () {
    const style = document.createElement('link');
    style.rel = 'stylesheet'; style.href = npm + 'maplibre-gl@5.6.0/dist/maplibre-gl.css';
    document.head.appendChild(style);
    const load = src => new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Chargement impossible : ' + src));
      document.head.appendChild(s);
    });
    const list = [npm + 'maplibre-gl@5.6.0/dist/maplibre-gl.js', npm + 'three@0.128.0/build/three.min.js',
      npm + 'three@0.128.0/examples/js/loaders/GLTFLoader.js', npm + 'meshoptimizer@0.18.1/meshopt_decoder.js', npm + 'pmtiles@3.2.1/dist/pmtiles.js',
      ...['carte3d.js', 'bruit.js', 'vie.js', 'nasa.js', 'monuments.js', 'batiments.js', 'lieux.js', 'sol.js', 'elements.js'].map(file => new URL(file, base).href)];
    return list.reduce((done, src) => done.then(() => load(src)), Promise.resolve());
  };
})();
