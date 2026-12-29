# Carte-3D

Carte du monde en 3D, open source, à intégrer dans vos projets web.
Démo : https://carte-3d-y44i.vercel.app

## Intégration

```html
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.css">
<div id="map" style="height:400px"></div>
<script src="https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.js"></script>
<script src="https://cdn.jsdelivr.net/gh/djabliameizafredy-a11y/Carte-3D@main/carte3d.js"></script>
<script>
  const carte = Carte3D.create({ container: 'map', center: [2.3522, 48.8566], mood: 'coucher' });
</script>
```

## Options

| Option | Défaut | Rôle |
|---|---|---|
| `container` | `'map'` | id ou élément HTML |
| `center` | Lomé | `[longitude, latitude]` |
| `zoom`, `pitch`, `bearing` | 16, 62, -30 | vue de départ |
| `mood` | `'jour'` | `'jour'`, `'coucher'`, `'nuit'` ou `'tableau'` |
| `trees` | `true` | arbres en 3D |
| `meteo` | `false` | météo en direct et jour ou nuit automatique (Open-Meteo, voir les limites) |
| `labels` | épurées | `'tout'` garde toutes les étiquettes du style |
| `cars` | `true` | voitures 3D simulées ; charger three.js r128 et `GLTFLoader.js` (three 0.128.0) puis `voitures.js` après `carte3d.js`. Le modèle `voiture.glb` est généré par `outils/voiture_blender.py` |
| `style` | OpenFreeMap Liberty | style de fond (schéma OpenMapTiles) |

Méthodes : `carte.setMood(nom)`, `carte.getMood()`, `carte.nextMood()`, `carte.previewWeather('pluie')` (avec `meteo`).
L’option `meteoTarget` place le cadre météo dans l’élément de votre choix.
`carte.map` donne accès à la carte MapLibre.

## Crédits et limites

- Données © contributeurs OpenStreetMap, tuiles OpenFreeMap (OpenMapTiles). Gardez l'attribution affichée.
- La démo utilise Photon et le serveur de démonstration OSRM, non prévus pour un gros trafic.
- Météo : Weather data by Open-Meteo.com (CC BY 4.0). API gratuite réservée à un usage non commercial, moins de 10 000 appels par jour.
- three.js : licence MIT. Le trafic est simulé. La forme et la position des nuages sont illustratives.
- MapLibre GL JS : licence BSD-3-Clause.

## Licence

MIT
