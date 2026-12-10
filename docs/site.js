/* India bloom calendar. By Neha Naveen. */
(async function () {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SHORT = MONTHS.map(m => m.slice(0, 3));
  const INK = '#1F1A4D', RANI = '#D4186C', MARIGOLD = '#FFB81C';
  const BOXES = {
    India: [68, 6.5, 97.5, 36], South: [74, 8, 85, 19.5], West: [68, 15, 80.5, 30.5], North: [73, 24, 84.5, 36],
    Central: [74, 17.5, 84.5, 26.5], East: [81.5, 17.5, 89, 27.5], Northeast: [88, 21.5, 97.5, 29.5],
    Bengaluru: [77.44, 12.83, 77.78, 13.14], Pune: [73.7, 18.4, 74.05, 18.65]
  };
  const AREA_NAMES = { India: 'All of India', South: 'South India', West: 'West India', North: 'North India',
    Central: 'Central India', East: 'East India', Northeast: 'Northeast India', Bengaluru: 'Bengaluru', Pune: 'Pune' };
  const FAMILIES = [['pink', 'Pink', '#EC5FA4'], ['yellow', 'Yellow', '#F5C226'], ['red', 'Red and orange', '#E8502E'], ['purple', 'Purple', '#8E5BD0'], ['white', 'White', '#FFFFFF']];
  const family = c => /pink|magenta/.test(c) ? 'pink' : /purple|lilac/.test(c) ? 'purple' : /yellow/.test(c) ? 'yellow' : /red|orange|maroon/.test(c) ? 'red' : 'white';
  const IN_BLOOM = 0.5, PEAK = 0.8;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const state = { month: new Date().getMonth() + 1, area: 'India', tree: null, colour: null, tab: 'now', playing: null, base: 'map', me: null };
  const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
  const seen = new Set(store.get('bloom.seen') || []);
  const lately = () => state.tab === 'lately';
  const hash = new URLSearchParams(location.hash.slice(1));
  if (BOXES[hash.get('a')]) state.area = hash.get('a'); else if (BOXES[store.get('bloom.area')]) state.area = store.get('bloom.area');
  if (hash.get('m') >= 1 && hash.get('m') <= 12) state.month = +hash.get('m');
  if (FAMILIES.some(f => f[0] === hash.get('c'))) state.colour = hash.get('c');

  /* One flower shape, used in the lists and on the map. */
  const PETALS = [0, 72, 144, 216, 288];
  document.body.insertAdjacentHTML('beforeend',
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><g id="fl"><g stroke="${INK}" stroke-width="1.4">` +
    PETALS.map(a => `<ellipse cy="-8" rx="5.4" ry="7.6" transform="rotate(${a})"/>`).join('') +
    `</g><circle r="4.3" fill="currentColor" stroke="${INK}" stroke-width="1.4"/></g></defs></svg>`);
  const heart = hex => {                       // the centre of the flower: marigold, or pink when the petals are yellow
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return r > 200 && g > 150 && b < 120 ? RANI : MARIGOLD;
  };
  const flower = (hex, size) => `<svg viewBox="-17 -17 34 34" width="${size}" height="${size}" aria-hidden="true"><use href="#fl" fill="${hex}" color="${heart(hex)}"/></svg>`;
  function flowerImage(hex, big) {             // the same flower on a canvas, for the map. "big" leaves room for a number in the middle.
    const s = big ? 112 : 72, c = document.createElement('canvas'); c.width = c.height = s;
    const x = c.getContext('2d'); x.translate(s / 2, s / 2); x.scale(2, 2); x.lineWidth = 1.5; x.strokeStyle = INK;
    for (const a of PETALS) {
      x.save(); x.rotate(a * Math.PI / 180); x.beginPath();
      if (big) x.ellipse(0, -15, 9.5, 10.5, 0, 0, 7); else x.ellipse(0, -8, 5.4, 7.6, 0, 0, 7);
      x.fillStyle = hex; x.fill(); x.stroke(); x.restore();
    }
    x.beginPath(); x.arc(0, 0, big ? 12.5 : 4.3, 0, 7); x.fillStyle = big ? '#FFFCF8' : heart(hex); x.fill(); x.stroke();
    return x.getImageData(0, 0, s, s);
  }

  /* The map underneath: OpenStreetMap streets, parks, lakes and names, in this site's own colours. No borders are drawn. */
  const nameOf = ['coalesce', ['get', 'name_en'], ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
  const vec = (id, layer, type, rest) => ({ id, type, source: 'osm', 'source-layer': layer, ...rest });
  const is = (...v) => ['match', ['get', 'class'], v, true, false];
  const label = (id, layer, filter, minzoom, size, colour, extra = {}) => vec(id, layer, 'symbol', { filter, minzoom, ...(extra.maxzoom ? { maxzoom: extra.maxzoom } : {}),
    layout: { 'text-field': nameOf, 'text-font': [extra.font || 'Noto Sans Regular'], 'text-size': size, 'text-max-width': 7, 'text-padding': 8, ...(extra.layout || {}) },
    paint: { 'text-color': colour, 'text-halo-color': 'rgba(255,250,242,.94)', 'text-halo-width': 1.7 } });
  const basemap = [
    { id: 'land', type: 'background', paint: { 'background-color': '#FFF8EE' } },
    vec('green', 'landcover', 'fill', { filter: is('wood', 'grass'), paint: { 'fill-color': '#DDF0D2' } }),
    vec('parks', 'park', 'fill', { paint: { 'fill-color': '#DDF0D2', 'fill-opacity': 0.55 } }),
    vec('water', 'water', 'fill', { paint: { 'fill-color': '#BDE6E0' } }),
    vec('rivers', 'waterway', 'line', { minzoom: 8, paint: { 'line-color': '#BDE6E0', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 14, 2.5] } }),
    vec('buildings', 'building', 'fill', { minzoom: 14.5, paint: { 'fill-color': '#F6EADB', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 16, 1] } }),
    vec('lanes-edge', 'transportation', 'line', { minzoom: 12.5, filter: is('minor', 'service', 'tertiary'), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#F1DFCF', 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12.5, 1, 16, 7.5, 18, 20] } }),
    vec('roads-edge', 'transportation', 'line', { minzoom: 8, filter: is('motorway', 'trunk', 'primary', 'secondary'), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#E6C3AC', 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 8, 1.1, 12, 3.6, 16, 12, 18, 28] } }),
    vec('lanes', 'transportation', 'line', { minzoom: 12.5, filter: is('minor', 'service', 'tertiary'), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12.5, 0.5, 16, 5.5, 18, 17] } }),
    vec('roads', 'transportation', 'line', { minzoom: 8, filter: is('motorway', 'trunk', 'primary', 'secondary'), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 8, 0.4, 12, 2.2, 16, 9.5, 18, 25] } }),
    { id: 'sat', type: 'raster', source: 'sat', layout: { visibility: 'none' } },
    label('lake-names', 'water_name', ['all'], 11, 11.5, '#3A8C84', { font: 'Noto Sans Italic' }),
    label('road-names', 'transportation_name', ['all'], 14, 11, '#6F6788', { layout: { 'symbol-placement': 'line' } }),
    label('areas', 'place', is('suburb', 'quarter', 'neighbourhood'), 10.2, ['interpolate', ['linear'], ['zoom'], 10.2, 10.5, 15, 13.5], '#4A4375', { font: 'Noto Sans Bold' }),
    label('towns', 'place', is('town', 'village'), 8, 12, '#6F6788'),
    // City names step aside for a bunch of flowers sitting on the city, so Delhi or Mumbai is never hidden under one.
    label('cities', 'place', is('city'), 3, ['interpolate', ['linear'], ['zoom'], 4, 11.5, 8, 14, 12, 18], INK, { font: 'Noto Sans Bold',
      layout: { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20], 'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'],
        'text-radial-offset': 2.5, 'text-justify': 'auto', 'text-padding': 3 } })
  ];
  const map = new maplibregl.Map({
    container: 'map', attributionControl: false, minZoom: 3, maxZoom: 18, dragRotate: false,
    bounds: BOXES[state.area], fitBoundsOptions: { padding: 24 }, maxBounds: [[52, -4], [112, 44]],
    style: { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: { osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
        sat: { type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] } },
      layers: basemap }
  });
  const ready = new Promise(r => map.once('style.load', r));   // not 'load', which would wait on the basemap tiles
  map.touchZoomRotate.disableRotation();
  ready.then(() => { const credit = document.querySelector('.maplibregl-ctrl-attrib'); if (credit && innerWidth <= 820) { credit.classList.remove('maplibregl-compact-show'); credit.removeAttribute('open'); } });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true,
    customAttribution: 'Sightings and photos: <a href="https://www.inaturalist.org" target="_blank">iNaturalist</a>. Imagery: Esri, Maxar' }));

  let trees, calendar, points, recent = { areas: {} }, spots = {};
  const get = f => fetch('data/' + f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
  try {
    const [t, c, p] = await Promise.all([get('trees.json'), get('calendar.json'), get('sightings.json')]);
    trees = t; calendar = c.trees; points = p;
    [recent, spots] = await Promise.all([get('recent.json').catch(() => recent), get('spots.json').catch(() => spots)]);
  } catch (e) {
    $('view').innerHTML = '<p class="empty"><b>The sightings are still being gathered.</b> Come back in a few minutes.</p>';
    return;
  }
  const T = trees.trees;
  T.forEach(t => { t.fam = family(t.colour); t.short = t.name.split(',')[0]; t.key = t.sci.replace(/[^A-Za-z]+/g, '_'); });
  if (hash.get('t')) { const i = T.findIndex(t => t.key === hash.get('t')); if (i >= 0) state.tree = i; }
  const niceDate = iso => { const [y, m, d] = iso.split('-'); return `${+d} ${SHORT[+m - 1]} ${y}`; };
  $('stats').textContent = `${trees.sightings.toLocaleString('en-IN')} photo sightings of ${T.length} trees. Updated ${niceDate(trees.updated)}, and again every Monday.`;
  $('area').innerHTML = Object.keys(BOXES).map(a => `<option value="${a}">${AREA_NAMES[a]}</option>`).join('');

  const entry = (i, area = state.area) => calendar[T[i].sci][area] || {};
  const value = (i, m, area = state.area) => { const e = entry(i, area); return e.index ? e.index[(m + 11) % 12] : null; };
  const inPlace = () => state.area === 'India' ? 'across India' : 'in ' + AREA_NAMES[state.area];
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const runs = months => {            // [3,4,5,11] -> "Mar to May, Nov"; [1,2,12] -> "Dec to Feb"
    if (!months || !months.length) return '';
    let ms = [...months].sort((x, y) => x - y);
    if (ms.length < 12 && ms[0] === 1 && ms[ms.length - 1] === 12) {      // the season runs over the new year
      let k = 1; while (k < ms.length && ms[k] === ms[k - 1] + 1) k++;
      ms = ms.slice(k).concat(ms.slice(0, k).map(m => m + 12));
    }
    const nm = m => SHORT[(m - 1) % 12], out = []; let a = ms[0], b = ms[0];
    for (const m of ms.slice(1).concat([99])) {
      if (m === b + 1) { b = m; continue; }
      out.push(a === b ? nm(a) : `${nm(a)} to ${nm(b)}`); a = b = m;
    }
    return out.join(', ');
  };
  const famOrder = Object.fromEntries(FAMILIES.map((f, i) => [f[0], i]));
  const bloomers = (m, colour = state.colour) => T.map((t, i) => i).filter(i => value(i, m) >= IN_BLOOM && (!colour || T[i].fam === colour)).sort((a, b) => value(b, m) - value(a, m));
  const status = (i, m) => { const v = value(i, m); return v >= PEAK ? ['at its peak', 'peak'] : value(i, m + 1) > v ? ['just starting', 'start'] : ['fading', 'fade']; };
  const thumb = t => t.photo ? `<img src="${esc(t.photo.square.replace('/square.', '/small.'))}" alt="" loading="lazy">` : `<span class="noimg">${flower(t.hex, 40)}</span>`;
  const km = d => d < 950 ? `${Math.round(d / 50) * 50 || 50} m` : `${(d / 1000).toFixed(d < 9500 ? 1 : 0)} km`;
  const dist = (a, b) => Math.hypot((a[1] - b[1]) * 111320, (a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180));

  await ready;
  T.forEach((t, i) => map.addImage('f' + i, flowerImage(t.hex), { pixelRatio: 2 }));
  FAMILIES.forEach(f => map.addImage('big-' + f[0], flowerImage(f[2], true), { pixelRatio: 2 }));
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const all = points.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p[0], p[1]] },
    properties: { m: p[2], t: p[3], f: p[4], id: p[5], r: p[6] || 0, rot: Math.round(rand() * 72), fam: T[p[3]].fam } }));
  const shown = () => all.filter(f => { const p = f.properties;
    return (state.tree != null ? p.t === state.tree : (lately() ? p.r : p.m === state.month) && (!state.colour || p.fam === state.colour)); });
  const count = fam => ['+', ['case', ['==', ['get', 'fam'], fam], 1, 0]];
  map.addSource('sightings', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 54, clusterMaxZoom: 11,
    clusterProperties: Object.fromEntries(FAMILIES.map(f => [f[0], count(f[0])])) });
  const most = ['case'];                                         // which colour of flower is most common in this bunch
  FAMILIES.forEach(f => most.push(['all', ...FAMILIES.filter(o => o !== f).map(o => ['>=', ['get', f[0]], ['get', o[0]]])], 'big-' + f[0]));
  most.push('big-pink');
  map.addLayer({ id: 'bunches', type: 'symbol', source: 'sightings', filter: ['has', 'point_count'], layout: {
    'icon-image': most, 'icon-allow-overlap': true, 'text-allow-overlap': true,
    'icon-size': ['step', ['get', 'point_count'], 0.72, 10, 0.86, 50, 1.02, 250, 1.2],
    'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': ['step', ['get', 'point_count'], 11, 50, 12.5, 250, 13.5] },
    paint: { 'text-color': INK } });
  map.addLayer({ id: 'flowers', type: 'symbol', source: 'sightings', filter: ['!', ['has', 'point_count']], layout: {
    'icon-image': ['concat', 'f', ['to-string', ['get', 't']]], 'icon-allow-overlap': true, 'icon-ignore-placement': true,
    'icon-rotate': ['get', 'rot'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.5, 9, 0.72, 13, 1, 16, 1.35] } });
  map.addSource('me', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'me-halo', type: 'circle', source: 'me', paint: { 'circle-radius': 16, 'circle-color': '#1A73E8', 'circle-opacity': 0.2 } });
  map.addLayer({ id: 'me', type: 'circle', source: 'me', paint: { 'circle-radius': 7, 'circle-color': '#1A73E8', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } });

  /* Tap a flower: show the photo someone took there. The photo comes straight from iNaturalist, with its credit. */
  let popup;
  function openSighting(p, lngLat) {
    const t = T[p.t];
    if (popup) popup.remove();
    popup = new maplibregl.Popup({ maxWidth: '290px', offset: 12 }).setLngLat(lngLat).setHTML(
      `<div class="pop"><div class="ph" id="ph"></div><b>${esc(t.short)}</b><span id="phmeta">Photographed in ${MONTHS[p.m - 1]}${p.f ? ', tagged as flowering' : ''}</span>` +
      `<small id="phby"></small><div class="popacts"><button data-tree="${p.t}">About this tree</button>` +
      `<a href="https://www.inaturalist.org/observations/${p.id}" target="_blank" rel="noopener">On iNaturalist</a></div></div>`).addTo(map);
    $('hint').hidden = true; popup.on('close', () => { $('hint').hidden = false; });
    popup.getElement().querySelector('[data-tree]').onclick = () => { popup.remove(); pickTree(+p.t); };
    fetch(`https://api.inaturalist.org/v1/observations/${p.id}`).then(r => r.json()).then(d => {
      const o = d.results && d.results[0]; if (!o || !document.getElementById('ph')) return;
      const ph = o.photos && o.photos[0];
      if (ph && ph.url) $('ph').innerHTML = `<img src="${esc(ph.url.replace('/square.', '/medium.'))}" alt="${esc(t.short)} photographed by ${esc(o.user && o.user.login)}">`;
      else $('ph').remove();
      const when = o.observed_on ? niceDate(o.observed_on) : MONTHS[p.m - 1];
      $('phmeta').textContent = `${when}${o.place_guess ? ' · ' + o.place_guess.split(',').slice(0, 2).join(',') : ''}`;
      if (ph) $('phby').textContent = `Photo: ${ph.attribution || (o.user && o.user.login) || 'iNaturalist observer'}`;
    }).catch(() => { const el = document.getElementById('ph'); if (el) el.remove(); });
  }
  map.on('click', 'flowers', e => openSighting(e.features[0].properties, e.features[0].geometry.coordinates.slice()));
  map.on('click', 'bunches', async e => {
    const f = e.features[0], zoom = await map.getSource('sightings').getClusterExpansionZoom(f.properties.cluster_id);
    map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(zoom + 0.3, 16), duration: 600 });
  });
  for (const layer of ['flowers', 'bunches']) {
    map.on('mouseenter', layer, () => map.getCanvas().style.cursor = 'pointer');
    map.on('mouseleave', layer, () => map.getCanvas().style.cursor = '');
  }

  /* The year: one column per month, one bar per tree in bloom. */
  function drawYear() {
    const cols = SHORT.map((_, i) => bloomers(i + 1).sort((a, b) => famOrder[T[a].fam] - famOrder[T[b].fam] || T[a].hex.localeCompare(T[b].hex)));
    const max = Math.max(...cols.map(c => c.length), 1), unit = Math.max(3, Math.min(9, Math.floor(98 / max)));
    $('year').innerHTML = cols.map((list, i) => `<button role="radio" class="col" data-m="${i + 1}" aria-checked="${i + 1 === state.month}" ` +
      `aria-label="${MONTHS[i]}: ${list.length} tree${list.length === 1 ? '' : 's'} in bloom"><span class="stack">` +
      list.map(t => `<i style="background:${T[t].hex};height:${unit - 1}px${state.tree != null && state.tree !== t ? ';opacity:.18' : ''}"></i>`).join('') +
      `</span><b>${SHORT[i]}</b></button>`).join('');
    $('yeartitle').textContent = `${state.colour ? FAMILIES.find(f => f[0] === state.colour)[1] + ' flowers through the year' : 'The year in flowers'} ${inPlace()}`;
  }
  $('year').onclick = e => { const b = e.target.closest('.col'); if (b) { state.month = +b.dataset.m; if (lately()) state.tab = 'now'; stop(); draw(); } };

  function drawFilters() {
    $('filters').innerHTML = `<button class="chip" data-c="" aria-pressed="${!state.colour}"><i class="any"></i>All</button>` +
      FAMILIES.map(f => `<button class="chip" data-c="${f[0]}" aria-pressed="${state.colour === f[0]}" aria-label="${f[1]} flowers"><i style="background:${f[2]}"></i>${f[1].split(' ')[0]}</button>`).join('');
  }
  $('filters').onclick = e => {
    const b = e.target.closest('.chip'); if (!b) return;
    state.colour = b.dataset.c || null; state.tree = null; stop(); draw();
  };

  /* Lists */
  const tick = i => `<button class="tick" data-seen="${i}" aria-pressed="${seen.has(T[i].sci)}" title="${seen.has(T[i].sci) ? 'You have seen this one' : 'Tick it off when you see one'}">${seen.has(T[i].sci) ? '&#10003; Seen' : 'Seen it?'}</button>`;
  const treeRow = (i, sub, pill) => { const t = T[i]; return `<li class="tree"><button class="open" data-tree="${i}">${thumb(t)}` +
    `<span class="txt"><b>${esc(t.short)}</b><span><i class="dot" style="background:${t.hex}"></i>${sub}</span></span></button>` +
    `<span class="side">${pill || ''}${tick(i)}</span></li>`; };
  function nearby() {                                        // the closest sightings of this month's trees, when we know where you are
    if (!state.me) return '';
    const best = {};
    for (const f of shown()) { const d = dist(state.me, f.geometry.coordinates), t = f.properties.t; if (!best[t] || d < best[t].d) best[t] = { d, f }; }
    const rows = Object.values(best).filter(b => b.d < 25000).sort((a, b) => a.d - b.d).slice(0, 5);
    if (!rows.length) return `<div class="near"><h3>Near you</h3><p>Nobody has photographed one of these in bloom within 25 km of you this month. If you spot one, post it on iNaturalist and it will show up here.</p></div>`;
    return `<div class="near"><h3>Closest to you</h3><ul>${rows.map((b, k) => `<li><button data-near="${k}">${flower(T[b.f.properties.t].hex, 22)}<b>${esc(T[b.f.properties.t].short)}</b><em>${km(b.d)} away</em></button></li>`).join('')}</ul></div>`;
  }
  let nearRows = [];
  function listNow() {
    const m = state.month, where = inPlace();
    if (lately()) {
      const rows = ((recent.areas || {})[state.area] || []).filter(([i]) => !state.colour || T[i].fam === state.colour);
      return `<h2 class="lead">Photographed ${where} since ${niceDate(recent.since)}</h2>` + (rows.length
        ? `<ul class="trees">${rows.map(([i, n]) => treeRow(i, `${cap(T[i].colour)} flowers`, `<span class="pill count">${n} photo${n === 1 ? '' : 's'}</span>`)).join('')}</ul>`
        : `<p class="empty">No fresh photos of these trees ${where} in the last 45 days.</p>`);
    }
    const list = bloomers(m), next = bloomers(m % 12 + 1).filter(i => value(i, m) < IN_BLOOM);
    const colour = state.colour ? FAMILIES.find(f => f[0] === state.colour)[1].toLowerCase() + ' ' : '';
    let html = `<h2 class="lead">${list.length || 'No'} ${colour}tree${list.length === 1 ? '' : 's'} in bloom ${where} in ${MONTHS[m - 1]}</h2>` + nearby();
    html += list.length ? `<ul class="trees">${list.map(i => { const [word, cls] = status(i, m);
        return treeRow(i, `${cap(T[i].colour)}, best in ${MONTHS[entry(i).peak - 1]}`, `<span class="pill ${cls}">${word}</span>`); }).join('')}</ul>`
      : `<p class="empty">Nothing ${colour ? 'in that colour ' : ''}is flowering ${where} in ${MONTHS[m - 1]}, as far as the sightings show. Try another month${state.colour ? ' or colour' : ''}.</p>`;
    if (next.length) html += `<h3 class="next">Starting in ${MONTHS[m % 12]}</h3><div class="chips">${next.map(i => `<button class="mini" data-tree="${i}">${flower(T[i].hex, 18)}${esc(T[i].short)}</button>`).join('')}</div>`;
    return html;
  }
  function listAll() {
    const here = T.map((t, i) => i).filter(i => entry(i).index && (!state.colour || T[i].fam === state.colour)).sort((a, b) => T[a].short.localeCompare(T[b].short));
    const got = here.filter(i => seen.has(T[i].sci)).length;
    return `<div class="passport"><p><b>${got} of ${here.length}</b> seen ${inPlace()}</p><i><u style="width:${here.length ? got / here.length * 100 : 0}%"></u></i>` +
      `<span>Tick a tree off when you spot one. Your list stays on this device.</span></div>` +
      `<ul class="trees compact">${here.map(i => { const e = entry(i);
        return `<li class="tree"><button class="open" data-tree="${i}">${thumb(T[i])}<span class="txt"><b>${esc(T[i].short)}</b>` +
          `<span class="strip">${e.index.map((v, k) => `<i style="background:${T[i].hex};opacity:${v >= IN_BLOOM ? 0.35 + 0.65 * v : 0.08}" class="${k + 1 === state.month ? 'on' : ''}"></i>`).join('')}</span></span></button>` +
          `<span class="side">${tick(i)}</span></li>`; }).join('')}</ul>`;
  }
  function treeView() {
    const i = state.tree, t = T[i], e = entry(i), where = inPlace(), sp = (spots[state.area] || {})[i] || [];
    const local = state.area === 'India' ? 'India' : AREA_NAMES[state.area];
    let when;
    if (e.index) when = `<p class="when">Flowers <b>${runs(e.window)}</b> ${where}, best in <b>${MONTHS[e.peak - 1]}</b>.` +
      (e.borrowed_from ? ` There are only ${e.n} photos from here, so this is the calendar for ${e.borrowed_from === 'India' ? 'all of India' : e.borrowed_from + ' India'}.` : '') + '</p>';
    else if (e.method === 'not seen here') when = `<p class="when">Hardly anyone has photographed this tree ${where} (${e.n || 0} photos), so it probably doesn't grow here. <button class="link" data-area="India">See it across India</button></p>`;
    else when = `<p class="when">There are too few flowering photos ${where} to say when it blooms yet (${e.n || 0} so far).</p>`;
    const strip = e.index ? `<div class="months">${e.index.map((v, k) => `<button data-m="${k + 1}" class="${k + 1 === state.month ? 'on' : ''}" title="${MONTHS[k]}${v >= PEAK ? ': peak' : v >= IN_BLOOM ? ': in bloom' : ''}">` +
      `<i style="background:${t.hex};opacity:${v >= IN_BLOOM ? 0.35 + 0.65 * v : 0.07}"></i><b>${SHORT[k][0]}</b></button>`).join('')}</div>` : '';
    const places = sp.length ? `<h3>Where to see it ${where}</h3><ol class="spots">${sp.map((s, k) => `<li><button data-spot="${k}"><b>${esc(s[0])}</b><em>${s[3]} photo${s[3] === 1 ? '' : 's'}</em></button></li>`).join('')}</ol>` +
      `<p class="cap">Places where people have photographed it most. Tap one to go there, then tap a flower to see the photo.</p>` : '';
    return `<button class="back" data-back>&larr; Back to the list</button>` +
      (t.photo ? `<figure class="hero"><img src="${esc(t.photo.medium)}" alt="${esc(t.short)} in flower"><figcaption>${esc(t.photo.credit)}</figcaption></figure>` : '') +
      `<div class="title">${flower(t.hex, 38)}<div><h2>${esc(t.short)}</h2><p class="sci"><i>${esc(t.sci)}</i>${t.name.includes(',') || t.other ? ' · ' + esc([t.name.split(',').slice(1).join(',').trim(), t.other].filter(Boolean).join(', ')) : ''}</p></div></div>` +
      `<p class="colourline"><i class="dot" style="background:${t.hex}"></i>${cap(t.colour)} flowers${t.showy ? '' : '. Small flowers, easy to miss'}</p>` +
      when + strip + places +
      `<div class="acts">${tick(i).replace('class="tick"', 'class="tick wide"')}<button class="btn" data-share>Copy link</button>` +
      `<a class="btn" href="https://www.inaturalist.org/taxa/${t.taxon_id}" target="_blank" rel="noopener">More on iNaturalist</a></div>` +
      `<p class="cap">Based on ${(e.n || 0).toLocaleString('en-IN')} photo${e.n === 1 ? '' : 's'} ${where}${local === 'India' ? '' : ` and ${t.photos.toLocaleString('en-IN')} across India`}.</p>`;
  }
  function drawView() {
    [...$('tabs').children].forEach(b => b.setAttribute('aria-selected', b.dataset.tab === state.tab));
    $('tabs').hidden = state.tree != null; $('panel').classList.toggle('one', state.tree != null);
    $('view').innerHTML = state.tree != null ? treeView() : state.tab === 'all' ? listAll() : listNow();
    $('stage').classList.toggle('lately', lately());
    if (state.me && state.tree == null) {
      const best = {}; for (const f of shown()) { const d = dist(state.me, f.geometry.coordinates), t = f.properties.t; if (!best[t] || d < best[t].d) best[t] = { d, f }; }
      nearRows = Object.values(best).filter(b => b.d < 25000).sort((a, b) => a.d - b.d).slice(0, 5);
    }
  }
  function drawRemind() {
    const slug = state.area.toLowerCase(), url = new URL(`cal/${slug}.ics`, document.baseURI).href;
    $('remind').innerHTML = `<b>Get a note on the 1st of every month</b><span>with what's in bloom ${inPlace()}.</span>` +
      `<div><a class="btn" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(url.replace(/^https:/, 'webcal:'))}" target="_blank" rel="noopener">Add to Google Calendar</a>` +
      `<a class="btn" href="cal/${slug}.ics" download>Apple or Outlook</a></div>`;
  }
  function setHash() {
    const h = new URLSearchParams({ a: state.area, m: state.month });
    if (state.colour) h.set('c', state.colour);
    if (state.tree != null) h.set('t', T[state.tree].key);
    history.replaceState(null, '', '#' + h);
  }
  function hint() {
    const z = map.getZoom(), n = shown().length;
    $('hint').textContent = !n ? 'No sightings to show for this choice' : state.tree != null ? `Every sighting of ${T[state.tree].short} in bloom. Tap a flower for the photo.`
      : z < 11.5 ? 'A big flower is a bunch of sightings. Tap it to zoom in.' : 'Tap a flower to see the photo taken there';
  }
  function draw() {
    $('area').value = state.area;
    map.getSource('sightings').setData({ type: 'FeatureCollection', features: shown() });
    drawYear(); drawFilters(); drawView(); drawRemind(); hint(); setHash();
  }

  function pickTree(i) { state.tree = i; stop(); draw(); $('panel').scrollTo({ top: 0, behavior: 'smooth' }); if (innerWidth <= 820) $('view').scrollIntoView({ behavior: 'smooth' }); }
  let toastTimer;
  const toast = msg => { $('toast').textContent = msg; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2600); };
  $('view').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.seen !== undefined) { const sci = T[+d.seen].sci; seen.has(sci) ? seen.delete(sci) : seen.add(sci); store.set('bloom.seen', [...seen]); if (seen.has(sci)) toast(`Ticked off. ${seen.size} tree${seen.size === 1 ? '' : 's'} seen so far.`); return drawView(); }
    if (d.tree !== undefined) return pickTree(+d.tree);
    if (d.back !== undefined) { state.tree = null; return draw(); }
    if (d.m !== undefined) { state.month = +d.m; return draw(); }
    if (d.area) { state.area = d.area; map.fitBounds(BOXES[state.area], { padding: 30, duration: 900 }); return draw(); }
    if (d.spot !== undefined) { const s = spots[state.area][state.tree][+d.spot]; return map.flyTo({ center: [s[1], s[2]], zoom: state.area === 'Bengaluru' || state.area === 'Pune' ? 15 : 11.6, duration: 1300 }); }
    if (d.near !== undefined && nearRows[+d.near]) { const f = nearRows[+d.near].f; map.flyTo({ center: f.geometry.coordinates, zoom: 15.5, duration: 1200 }); return openSighting(f.properties, f.geometry.coordinates); }
    if (d.share !== undefined) { setHash(); const done = () => toast('Link copied. Paste it anywhere to share this tree.'); return navigator.clipboard ? navigator.clipboard.writeText(location.href).then(done, () => toast(location.href)) : toast(location.href); }
  };
  $('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { state.tab = t; if (t === 'lately') state.month = new Date().getMonth() + 1; stop(); draw(); } };
  $('area').onchange = e => { state.area = e.target.value; store.set('bloom.area', state.area); map.fitBounds(BOXES[state.area], { padding: 30, duration: 900 }); draw(); };
  $('base').onclick = e => {
    const b = e.target.dataset.base; if (!b) return;
    [...$('base').children].forEach(x => x.setAttribute('aria-checked', x.dataset.base === b));
    map.setLayoutProperty('sat', 'visibility', b === 'sat' ? 'visible' : 'none');
  };
  function stop() { if (state.playing) { clearInterval(state.playing); state.playing = null; $('play').innerHTML = '&#9654; Play the year'; $('play').setAttribute('aria-pressed', 'false'); } }
  $('play').onclick = () => {
    if (state.playing) return stop();
    $('play').innerHTML = '&#10073;&#10073; Pause'; $('play').setAttribute('aria-pressed', 'true'); if (lately()) state.tab = 'now'; state.tree = null;
    state.playing = setInterval(() => { state.month = state.month % 12 + 1; draw(); }, 1500);
  };
  $('locate').onclick = () => {
    if (!navigator.geolocation) return toast('This browser can\'t share your location.');
    $('locate').textContent = 'Finding you';
    navigator.geolocation.getCurrentPosition(pos => {
      $('locate').textContent = 'Near me';
      const at = [pos.coords.longitude, pos.coords.latitude], b = BOXES.India;
      if (at[0] < b[0] || at[0] > b[2] || at[1] < b[1] || at[1] > b[3]) return toast('You seem to be outside India. The map covers India for now.');
      state.me = at; state.tree = null; state.tab = 'now';
      const city = ['Bengaluru', 'Pune'].find(c => at[0] > BOXES[c][0] && at[0] < BOXES[c][2] && at[1] > BOXES[c][1] && at[1] < BOXES[c][3]);
      if (city) { state.area = city; store.set('bloom.area', city); }
      map.getSource('me').setData({ type: 'Feature', geometry: { type: 'Point', coordinates: at }, properties: {} });
      map.flyTo({ center: at, zoom: 13.2, duration: 1400 });
      draw();
    }, () => { $('locate').textContent = 'Near me'; toast('Couldn\'t get your location. Pick your region from the list instead.'); }, { timeout: 10000 });
  };
  map.on('zoomend', hint);

  draw();
  window.bloom = { state, map, draw, T };
})();
