/* India bloom calendar. By Neha Naveen. */
(async function () {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SHORT = MONTHS.map(m => m.slice(0, 3));
  const BOXES = {
    India: [68, 6.5, 97.5, 36], South: [74, 8, 85, 19.5], West: [68, 15, 80.5, 30.5], North: [73, 24, 84.5, 36],
    Central: [74, 17.5, 84.5, 26.5], East: [81.5, 17.5, 89, 27.5], Northeast: [88, 21.5, 97.5, 29.5],
    Bengaluru: [77.35, 12.75, 77.85, 13.2], Pune: [73.7, 18.4, 74.05, 18.65]
  };
  const AREA_NAMES = { India: 'All of India', South: 'South India', West: 'West India', North: 'North India',
    Central: 'Central India', East: 'East India', Northeast: 'Northeast India', Bengaluru: 'Bengaluru', Pune: 'Pune' };
  const CITIES = [['Delhi', 77.21, 28.61], ['Mumbai', 72.88, 19.08], ['Bengaluru', 77.59, 12.97], ['Chennai', 80.27, 13.08],
    ['Kolkata', 88.36, 22.57], ['Hyderabad', 78.49, 17.39], ['Pune', 73.86, 18.52], ['Ahmedabad', 72.57, 23.02],
    ['Jaipur', 75.79, 26.91], ['Lucknow', 80.95, 26.85], ['Kochi', 76.27, 9.93], ['Guwahati', 91.74, 26.14], ['Bhopal', 77.41, 23.26]];
  const $ = id => document.getElementById(id);
  const state = { month: new Date().getMonth() + 1, area: 'India', tree: null, playing: null };

  const map = new maplibregl.Map({
    container: 'map', attributionControl: false, minZoom: 3, maxZoom: 17, dragRotate: false,
    bounds: BOXES.India, fitBoundsOptions: { padding: 20 },
    style: { version: 8, sources: {
        sat: { type: 'raster', tileSize: 256, maxzoom: 18,
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] } },
      layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#120c14' } },
        { id: 'sat', type: 'raster', source: 'sat',
          paint: { 'raster-brightness-max': ['interpolate', ['linear'], ['zoom'], 5, 0.45, 12, 0.8],
                   'raster-saturation': ['interpolate', ['linear'], ['zoom'], 5, -0.5, 12, -0.1] } }] }
  });
  const ready = new Promise(r => map.once('load', r));
  ready.then(() => { const el = document.querySelector('.maplibregl-ctrl-attrib'); if (el && innerWidth <= 760) { el.classList.remove('maplibregl-compact-show'); el.removeAttribute('open'); } });   // listen now: the data may arrive after the map has loaded
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Imagery: Esri, Maxar, Earthstar Geographics' }));
  for (const [name, lng, lat] of CITIES) {
    const el = document.createElement('div'); el.textContent = name;
    el.className = 'city' + (['Delhi', 'Mumbai', 'Bengaluru', 'Kolkata', 'Hyderabad', 'Guwahati'].includes(name) ? '' : ' minor');
    new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(map);
  }

  const minor = () => document.getElementById('map').classList.toggle('far', map.getZoom() < 4.4);
  map.on('zoom', minor); minor();

  let trees, calendar, points;
  try {
    const get = f => fetch('data/' + f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
    const [t, c, p] = await Promise.all([get('trees.json'), get('calendar.json'), get('sightings.json')]);
    trees = t; calendar = c.trees; points = p;
  } catch (e) {
    $('now').innerHTML = '<h2>The sightings are being collected</h2><p class="note">Check back in a little while.</p>';
    return;
  }
  const T = trees.trees;
  $('stats').textContent = `${trees.sightings.toLocaleString('en-IN')} photo sightings of ${T.length} trees. Updated ${trees.updated}.`;

  const entry = (sci, area) => calendar[sci][area] || {};
  const value = (sci, area, m) => { const e = entry(sci, area); return e.index ? e.index[m - 1] : null; };
  const runs = months => {            // [3,4,5,11] -> "Mar to May, Nov"
    if (!months || !months.length) return '';
    const out = []; let a = months[0], b = months[0];
    for (const m of months.slice(1).concat([99])) {
      if (m === b + 1) { b = m; continue; }
      out.push(a === b ? SHORT[a - 1] : `${SHORT[a - 1]} to ${SHORT[b - 1]}`); a = b = m;
    }
    return out.join(', ');
  };
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  await ready;
  map.addSource('sightings', { type: 'geojson', data: { type: 'FeatureCollection',
    features: points.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p[0], p[1]] },
      properties: { m: p[2], t: p[3], f: p[4], id: p[5], hex: T[p[3]].hex } })) } });
  map.addLayer({ id: 'glow', type: 'circle', source: 'sightings', paint: {
    'circle-color': ['get', 'hex'], 'circle-blur': 1, 'circle-opacity': 0.35,
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 5, 8, 10, 13, 18] } });
  map.addLayer({ id: 'dots', type: 'circle', source: 'sightings', paint: {
    'circle-color': ['get', 'hex'], 'circle-opacity': 0.92,
    'circle-stroke-color': 'rgba(20,10,20,.6)', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 5, 0, 10, 1],
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 1.6, 6, 2.6, 10, 5, 14, 8] } });
  map.on('click', 'dots', e => {
    const p = e.features[0].properties, t = T[p.t];
    new maplibregl.Popup({ maxWidth: '240px' }).setLngLat(e.lngLat).setHTML(
      `<b>${t.name}</b><br><i>${t.sci}</i><br>Photographed in ${MONTHS[p.m - 1]}${p.f ? ', tagged flowering' : ''}<br>` +
      `<a href="https://www.inaturalist.org/observations/${p.id}" target="_blank" rel="noopener">See the photo on iNaturalist</a>`).addTo(map);
  });
  map.on('mouseenter', 'dots', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave', 'dots', () => map.getCanvas().style.cursor = '');

  function drawMap() {
    const f = ['all', ['==', ['get', 'm'], state.month]];
    if (state.tree !== null) f.push(['==', ['get', 't'], state.tree]);
    map.setFilter('dots', f); map.setFilter('glow', f);
  }

  function label(v) { return v >= 0.8 ? 'at its peak' : v >= 0.5 ? 'in bloom' : 'a few out'; }

  function drawNow() {
    const rows = T.map((t, i) => ({ t, i, v: value(t.sci, state.area, state.month), e: entry(t.sci, state.area) }))
      .filter(r => r.v !== null && r.v >= 0.25).sort((a, b) => b.v - a.v);
    const unknown = T.filter(t => !entry(t.sci, state.area).index).length;
    const where = state.area === 'India' ? 'across India' : 'in ' + AREA_NAMES[state.area];
    let html = `<h2>${MONTHS[state.month - 1]} ${where}</h2>`;
    if (!rows.length) html += '<p class="note">A quiet month. Nothing on the list is flowering in numbers here. Try another month.</p>';
    for (const r of rows) {
      html += `<button class="tree-row" data-tree="${r.i}"><span class="dot" style="background:${r.t.hex}"></span>` +
        `<span><b>${r.t.name}</b><small>${r.t.colour} · peaks in ${MONTHS[r.e.peak - 1]}</small></span>` +
        `<span><span class="tag">${label(r.v)}</span><span class="bar"><i style="width:${Math.round(r.v * 100)}%;background:${r.t.hex}"></i></span></span></button>`;
    }
    if (unknown) html += `<p class="note">${unknown} of the ${T.length} trees don't have enough sightings here yet to say.</p>`;
    $('now').innerHTML = html;
  }

  function drawYear() {
    let html = `<h2>The year ${state.area === 'India' ? 'across India' : 'in ' + AREA_NAMES[state.area]}</h2><div class="grid"><span></span>` +
      SHORT.map(m => `<span class="h">${m[0]}</span>`).join('');
    const rows = T.map((t, i) => ({ t, i, e: entry(t.sci, state.area) })).filter(r => r.e.index).sort((a, b) => a.e.peak - b.e.peak);
    for (const r of rows) {
      html += `<button class="name" data-tree="${r.i}" title="${r.t.name}">${r.t.name.split(',')[0]}</button>` +
        r.e.index.map((v, m) => `<div class="cell" title="${r.t.name}, ${MONTHS[m]}" style="background:${rgba(r.t.hex, Math.max(0.06, v))}${m + 1 === state.month ? ';outline:1px solid #f2b544' : ''}"></div>`).join('');
    }
    $('year').innerHTML = html + '</div><p class="note">Brighter means more of that tree in flower. Tap a tree for details.</p>';
  }

  function drawTree() {
    const t = T[state.tree], e = entry(t.sci, state.area);
    let html = `<button class="back" id="back">&larr; All trees</button><h2><span class="dot" style="display:inline-block;background:${t.hex};vertical-align:-1px"></span> ${t.name}</h2><p class="note"><i>${t.sci}</i> · ${t.colour} flowers</p>`;
    if (e.index) {
      html += `<div class="strip">${e.index.map(v => `<div style="background:${rgba(t.hex, Math.max(0.06, v))}"></div>`).join('')}${SHORT.map(m => `<span>${m[0]}</span>`).join('')}</div>` +
        `<p><b>Peaks in ${MONTHS[e.peak - 1]}.</b> In bloom ${runs(e.window)} ${state.area === 'India' ? 'across India' : 'in ' + AREA_NAMES[state.area]}.</p>`;
      const basis = e.method === 'flowering tags' ? `${e.n_flowering.toLocaleString('en-IN')} sightings tagged as flowering`
        : e.method === 'all photos' ? `${e.n.toLocaleString('en-IN')} photos (people mostly photograph this tree in flower)` : '';
      html += `<p class="note">${e.borrowed_from ? `Only ${e.n} photos here so far, so this uses ${AREA_NAMES[e.borrowed_from] || e.borrowed_from}'s calendar.` : 'Based on ' + basis + ', adjusted for how many plant photos are taken each month.'}</p>`;
    } else {
      html += `<p class="note">Not enough flowering sightings here yet to say when it blooms (${e.n || 0} photos so far).</p>`;
    }
    html += `<a class="cta" target="_blank" rel="noopener" href="https://www.inaturalist.org/observations?taxon_id=${t.taxon_id}&place_id=6681&month=${state.month}">See ${MONTHS[state.month - 1]} photos on iNaturalist</a>` +
      `<p class="note">Seen one? Add your photo on iNaturalist and it joins the map at the next weekly update.</p>`;
    $('tree').innerHTML = html;
    $('back').onclick = () => { state.tree = null; draw(); };
  }

  function draw() {
    [...$('months').children].forEach((b, i) => b.setAttribute('aria-checked', i + 1 === state.month));
    const showTree = state.tree !== null, yearTab = $('tab-year').getAttribute('aria-selected') === 'true';
    $('tree').hidden = !showTree; $('now').hidden = showTree || yearTab; $('year').hidden = showTree || !yearTab;
    if (showTree) drawTree(); else if (yearTab) drawYear(); else drawNow();
    drawMap();
  }

  $('months').innerHTML = SHORT.map((m, i) => `<button role="radio" aria-label="${MONTHS[i]}" data-m="${i + 1}">${m[0]}</button>`).join('');
  $('months').onclick = e => { const m = e.target.dataset.m; if (m) { state.month = +m; stop(); draw(); } };
  $('area').innerHTML = Object.keys(BOXES).map(a => `<option value="${a}">${AREA_NAMES[a]}</option>`).join('');
  $('area').onchange = e => { state.area = e.target.value; map.fitBounds(BOXES[state.area], { padding: 30, duration: 900 }); draw(); };
  for (const id of ['tab-now', 'tab-year']) $(id).onclick = () => {
    $('tab-now').setAttribute('aria-selected', id === 'tab-now'); $('tab-year').setAttribute('aria-selected', id === 'tab-year');
    state.tree = null; draw();
  };
  document.getElementById('panel').addEventListener('click', e => {
    const b = e.target.closest('[data-tree]'); if (b) { state.tree = +b.dataset.tree; draw(); }
  });
  function stop() { if (state.playing) { clearInterval(state.playing); state.playing = null; $('play').innerHTML = '&#9654;'; } }
  $('play').onclick = () => {
    if (state.playing) return stop();
    $('play').innerHTML = '&#10073;&#10073;';
    state.playing = setInterval(() => { state.month = state.month % 12 + 1; draw(); }, 1100);
  };
  draw();
  window.bloom = { state, map, draw };
})();
