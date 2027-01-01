// Composant React pour Carte-3D (licence MIT). <Carte3D center={[2.29, 48.86]} mood="jour" style={{ height: 500 }} />
import { useEffect, useRef } from 'react';

const SCRIPT = 'https://cdn.jsdelivr.net/gh/djabliameizafredy-a11y/Carte-3D@main/charger.js';
let loading;   // les bibliothèques ne sont chargées qu'une fois
function load() {
  return loading || (loading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.onload = () => window.Carte3DCharger().then(resolve, reject);
    s.onerror = () => reject(new Error('Carte3D : chargement impossible'));
    document.head.appendChild(s);
  }));
}

export default function Carte3D({ center, zoom, pitch, bearing, mood, meteo = false, onReady, className, style = { height: 400 } }) {
  const box = useRef(null);
  useEffect(() => {
    let carte, gone = false;
    load().then(() => {
      if (gone) return;
      carte = window.Carte3D.create({ container: box.current, center, zoom, pitch, bearing, mood, meteo });
      onReady?.(carte);
    }).catch(error => console.error(error));
    return () => { gone = true; carte?.map.remove(); };
  }, []);   // les options sont lues à la création de la carte
  return <div ref={box} className={className} style={style} />;
}
