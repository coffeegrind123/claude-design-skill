# Maps and geography

**When to use:** any map, and any deliverable where geography would make a stronger graphic (where customers are, a route, regional figures, an office footprint).

A map is a data problem, not an illustration. Never draw country outlines, coastlines or street layouts by hand: invented geography is always wrong somewhere, and people notice. Load real geometry and render it.

Build the map page as plain HTML with ordinary `<script>` tags in `<head>`. For charts layered on a map, see `references/skills/d3-visualization/SKILL.md`.

## Static and exported maps: d3-geo + TopoJSON

Static and exported work (decks, documents, posters, social graphics, animation frames) gets a d3-geo rendering of TopoJSON.

- Data: `https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json` (Natural Earth, public domain). Keep this version-pinned URL as written.
- Turn the topology into GeoJSON features with `topojson.feature(topology, topology.objects.countries)`; internal borders with `topojson.mesh(topology, topology.objects.countries, (a, b) => a !== b)`.
- Draw with `d3.geoPath()` and pick the projection by extent: a world view uses `d3.geoNaturalEarth1()`; a single region uses `d3.geoMercator().fitSize([w, h], feature)`. d3-geo is part of the d3 bundle.

Load the libraries only through these pinned tags with integrity hashes. They fail closed if the file is altered; any other CDN script would load unchecked, so change no version, URL or hash, and add nothing else from a CDN.

```html
<script src="https://unpkg.com/d3@7.9.0/dist/d3.min.js" integrity="sha384-CjloA8y00+1SDAUkjs099PVfnY2KmDC2BZnws9kh8D/lX1s46w6EPhpXdqMfjK6i" crossorigin="anonymous"></script>
<script src="https://unpkg.com/topojson-client@3.1.0/dist/topojson-client.min.js" integrity="sha384-Ukv1p/xTma6P4/2bY5KzWBw+ydSpXmhCMtyciIQVDJ1RmOxtCYNMF1uXT9T63H67" crossorigin="anonymous"></script>
```

```js
const W = 960, H = 500;
const topo = await d3.json('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json');
const countries = topojson.feature(topo, topo.objects.countries);
const projection = d3.geoNaturalEarth1().fitSize([W, H], { type: 'Sphere' });
const path = d3.geoPath(projection);
const svg = d3.select('#map');
svg.append('path').attr('d', path({ type: 'Sphere' })).attr('fill', '#dfe8ec');
svg.append('g').selectAll('path').data(countries.features).join('path')
  .attr('d', path)
  .attr('fill', d => d.properties.name === 'Brazil' ? '#c2552d' : '#cfc8b8');
svg.append('path')
  .attr('d', path(topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b)))
  .attr('fill', 'none').attr('stroke', '#f4f1ea').attr('stroke-width', 0.5);
```

Inline SVG from d3 exports cleanly to PNG and PDF; live tile maps do not. So an exported deliverable always uses d3 geometry, never an embedded tile map.

## Interactive street-level maps: Leaflet + OpenStreetMap

When the map must pan and zoom (a prototype, a website, a store locator), use Leaflet over OpenStreetMap tiles, and load it only via the two tags below. Don't drop the CSS: Leaflet without its stylesheet lays tiles out as a jumbled mosaic.

```html
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H" crossorigin="anonymous">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH" crossorigin="anonymous"></script>
```

```js
const map = L.map('map').setView([51.505, -0.09], 13);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap contributors',
}).addTo(map);
```

The attribution is a condition of OpenStreetMap's licence: never remove it.

## Checking the render

The page fetches its geometry at runtime, and `google-chrome --screenshot --virtual-time-budget=…` can stall waiting on that fetch. Render through the DevTools protocol with a real wait instead: the `render-frames.mjs` script in `references/claude-design/animated-video.md` captures one frame with `WAIT=4000 SEEK=0 node render-frames.mjs Map.html out 0.04 25 '#map'` (`WAIT` is the settle time in ms after load; raise it for heavy data). `Read` the PNG, then give the user the absolute path of the HTML.
