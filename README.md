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
| `relief` | `true` | relief 3D vu de loin (sous le zoom 13,5), teintes d’altitude et ombrage |
| `life` | `true` | ville vivante simulée ; charger three.js r128, `GLTFLoader.js` (0.128.0) et `vie.js`. Modèles `voiture.glb` et `objets.glb` générés par les scripts Blender de `outils/` |
| `style` | OpenFreeMap Liberty | style de fond (schéma OpenMapTiles) |

Méthodes : `carte.setMood(nom)`, `carte.getMood()`, `carte.nextMood()`, `carte.previewWeather('pluie')` (avec `meteo`).
L’option `meteoTarget` place le cadre météo dans l’élément de votre choix.
`carte.setShow(nom, vrai/faux)` règle l’affichage : `trafic`, `pietons`, `arbres`, `ambiance`, `meteo`, `leger`.
`carte.map` donne accès à la carte MapLibre.

Le trafic, les passants, les fontaines des places et les cheminées sont simulés pour l’ambiance.

## Données NASA (facultatif)

```js
// après avoir chargé nasa.js
const nasa = Carte3D.nasa(carte.map);
carte.map.on('load', () => nasa.view('satellite')); // ou 'lumieres', ou '' pour la carte normale
nasa.setDay(7);                                     // image d’il y a 7 jours (1 à 30)
nasa.events(true);                                  // incendies, tempêtes, volcans
```

We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS).

## Monuments 3D

Chargez `monuments.js` après three.js et `GLTFLoader.js`, puis :

```js
const monuments = Carte3D.monuments(carte.map);
carte.map.on('load', () => monuments.add({ name: 'Mon lieu', lng: 2.29, lat: 48.85, file: 'mon-modele.glb', heading: 0 }));
```

La tour Eiffel et les pyramides de Gizeh sont des modèles simplifiés (`outils/sites_blender.py`). Le Monument de l’Indépendance de Lomé est une version stylisée, faite d’après des descriptions (dimensions et orientation estimées). L’œuvre originale reste à ses auteurs (Georges Coustère et Paul Ahyi).

## Bâtiments Google Open Buildings et Microsoft (facultatif)

Chargez `pmtiles` (3.x) puis `batiments.js`, et appelez `Carte3D.batiments(carte.map)`. Les empreintes complètent les bâtiments OpenStreetMap ; leur hauteur est estimée d’après leur surface. Données sous licence ODbL (attribution affichée), hébergées par Source Cooperative.

## Crédits et limites

- Données © contributeurs OpenStreetMap, tuiles OpenFreeMap (OpenMapTiles). Gardez l'attribution affichée.
- La démo utilise Photon et le serveur de démonstration OSRM, non prévus pour un gros trafic.
- Météo : Weather data by Open-Meteo.com (CC BY 4.0). API gratuite réservée à un usage non commercial, moins de 10 000 appels par jour.
- three.js : licence MIT. Le trafic est simulé. La forme et la position des nuages sont illustratives.
- Altitudes : Terrain Tiles (Mapzen, AWS Open Data). Attribution des sources : https://github.com/tilezen/joerd/blob/master/docs/attribution.md
- FastNoiseLite (MIT, `bruit.js`, facultatif) : sols et nuages naturels. meshoptimizer (MIT) : `objets.glb` et `voiture.glb` sont compressés, chargez `meshopt_decoder.js` (0.18.1) avant `vie.js`.
- MapLibre GL JS : licence BSD-3-Clause.

## Licence

MIT
