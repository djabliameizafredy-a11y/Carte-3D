# Carte-3D

Carte du monde en 3D, open source, à intégrer dans vos projets web.

**[Page d’accueil](https://carte-3d-y44i.vercel.app)** · [Carte](https://carte-3d-y44i.vercel.app/carte.html) · [Exemple minimal](exemple.html)

![Monument de l’Indépendance de Lomé (rendu du modèle)](docs/monument-independance.png)

## Fonctions

- Bâtiments 3D, routes à l’échelle, relief, eau animée, ambiances jour, coucher, nuit et tableau de bord
- Ville animée (simulée) : véhicules, trains, avions, feux, passants, arbres, fontaines, fumée
- Météo, images satellite et événements naturels (NASA), monuments en 3D

## Démarrage

```html
<div id="map" style="height:500px"></div>
<script src="https://cdn.jsdelivr.net/gh/djabliameizafredy-a11y/Carte-3D@main/charger.js"></script>
<script>
  Carte3DCharger().then(() => {
    const carte = Carte3D.create({ container: 'map', center: [2.2945, 48.8584] });
    Carte3D.monuments(carte.map);   // facultatif
    Carte3D.batiments(carte.map);   // facultatif
  });
</script>
```

Le CDN peut garder une ancienne version quelque temps. En production, remplacez `@main` par un numéro de commit.

## React

Copiez `react/Carte3D.jsx` dans votre projet :

```jsx
<Carte3D center={[2.2945, 48.8584]} mood="jour" style={{ height: 500 }} />
```

## Éléments à ajouter ([exemples en direct](https://carte-3d-y44i.vercel.app/exemples.html))

```js
const elements = Carte3D.elements(carte);
const pin = elements.marker({ lng: 1.216, lat: 6.13, label: 'Ici', popup: 'Détails' });
elements.line([[1.216, 6.13], [1.225, 6.122]]);
elements.arc([1.22, 6.13], [2.35, 48.85]);
elements.clusters([{ lng: 1.2, lat: 6.1, name: 'A' }, { lng: 1.21, lat: 6.11, name: 'B' }]);
elements.autoTheme();     // suit le thème clair ou sombre de l’appareil
pin.remove(); elements.clear();
```

## Options de `Carte3D.create`

| Option | Défaut | Rôle |
|---|---|---|
| `container` | `'map'` | id ou élément HTML |
| `center`, `zoom`, `pitch`, `bearing` | Lomé, 16, 62, -30 | vue de départ |
| `mood` | `'jour'` | `'jour'`, `'coucher'`, `'nuit'`, `'tableau'` |
| `meteo` | `false` | météo en direct (voir les limites) |
| `life` | `true` | ville animée |
| `relief`, `trees` | `true` | relief vu de loin, arbres |
| `labels` | épurées | `'tout'` garde toutes les étiquettes |
| `show` | tout | `{ trafic, pietons, arbres, ambiance, meteo, leger }` |

Méthodes : `setMood(nom)`, `getMood()`, `nextMood()`, `setShow(nom, vrai)`, `previewWeather(type)`, et `map` (la carte MapLibre).

## Modules

```js
const nasa = Carte3D.nasa(carte.map);
nasa.view('satellite');   // 'lumieres', ou '' ; après l’évènement 'load'
nasa.setDay(7);           // image d’il y a 7 jours (1 à 30)
nasa.events(true);        // incendies, tempêtes, volcans

Carte3D.sol(carte.map);     // sol et arbres d’après ESA WorldCover
Carte3D.lieux(carte.map);   // commerces et services à toucher
const monuments = Carte3D.monuments(carte.map);
carte.map.on('load', () => monuments.add({ name: 'Mon lieu', lng: 2.29, lat: 48.85, file: 'mon-modele.glb' }));
```

## Modèles 3D

![Objets modélisés dans Blender](docs/objets-blender.png)

Les scripts de `outils/` génèrent les modèles avec Blender.

## Données, crédits et limites

Gardez les attributions affichées sur la carte.

| Source | Usage | Conditions à vérifier |
|---|---|---|
| OpenStreetMap, OpenFreeMap, OpenMapTiles | fond de carte | attribution |
| Google Open Buildings et Microsoft, via VIDA | bâtiments manquants, hauteurs estimées | ODbL |
| ESA WorldCover 2021 (tuiles Terrascope) | sol et zones boisées | CC BY 4.0 |
| Terrain Tiles (Mapzen) | relief | [attributions](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| Open-Meteo | météo | CC BY 4.0, API gratuite non commerciale |
| NASA GIBS et EONET | satellite, événements | crédit à la NASA |
| Photon, OSRM (démo seulement) | recherche, itinéraire | pas pour un gros trafic |

We acknowledge the use of imagery provided by services from NASA’s Global Imagery Browse Services (GIBS), part of NASA’s Earth Science Data and Information System (ESDIS).

- Le trafic, les passants, les feux, les fontaines des places et les cheminées sont **simulés**.
- Les monuments sont des modèles stylisés. L’œuvre originale du Monument de l’Indépendance reste à ses auteurs (Georges Coustère et Paul Ahyi).
- Bibliothèques : MapLibre GL JS (BSD-3-Clause), three.js, pmtiles (BSD-3-Clause), FastNoiseLite et meshoptimizer (MIT).

## Licence

Code sous licence MIT. Les données gardent leurs propres licences.
