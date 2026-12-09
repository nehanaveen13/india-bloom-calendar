/* India bloom calendar. By Neha Naveen. */
(async function () {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SHORT = MONTHS.map(m => m.slice(0, 3));
  const INK = '#1F1A4D', RANI = '#D4186C', MARIGOLD = '#FFB81C';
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
  const state = { month: new Date().getMonth() + 1, area: 'India', tree: null, lately: false, playing: null, first: true };

  /* One flower shape, used everywhere: the wheel, the lists and the map. */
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
  function flowerImage(hex) {                  // the same flower on a canvas, for the map
    const s = 72, c = document.createElement('canvas'); c.width = c.height = s;
    const x = c.getContext('2d'); x.translate(s / 2, s / 2); x.scale(2, 2); x.lineWidth = 1.5; x.strokeStyle = INK;
    for (const a of PETALS) {
      x.save(); x.rotate(a * Math.PI / 180); x.beginPath(); x.ellipse(0, -8, 5.4, 7.6, 0, 0, 7); x.fillStyle = hex; x.fill(); x.stroke(); x.restore();
    }
    x.beginPath(); x.arc(0, 0, 4.3, 0, 7); x.fillStyle = heart(hex); x.fill(); x.stroke();
    return x.getImageData(0, 0, s, s);
  }

  const map = new maplibregl.Map({
    container: 'map', attributionControl: false, minZoom: 3, maxZoom: 17, dragRotate: false,
    bounds: BOXES.India, fitBoundsOptions: { padding: 24 },
    style: { version: 8, sources: {
        land: { type: 'geojson', data: 'vendor/land.json' },
        sat: { type: 'raster', tileSize: 256, maxzoom: 18,
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] } },
      layers: [{ id: 'sea', type: 'background', paint: { 'background-color': '#9ADBD2' } },
        { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#FFF6EE' } },
        { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': INK, 'line-width': 1.5, 'line-opacity': 0.6 } },
        { id: 'sat', type: 'raster', source: 'sat', minzoom: 6.5,
          paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 6.5, 0, 9, 0.92] } }] }
  });
  const ready = new Promise(r => map.once('load', r));   // listen now: the data may arrive after the map has loaded
  ready.then(() => { const el = document.querySelector('.maplibregl-ctrl-attrib'); if (el && innerWidth <= 800) { el.classList.remove('maplibregl-compact-show'); el.removeAttribute('open'); } });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Land: Natural Earth. Imagery: Esri, Maxar, Earthstar Geographics' }));
  for (const [name, lng, lat] of CITIES) {
    const el = document.createElement('div'); el.textContent = name;
    el.className = 'city' + (['Delhi', 'Mumbai', 'Bengaluru', 'Kolkata', 'Hyderabad', 'Guwahati'].includes(name) ? '' : ' minor');
    new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, 6] }).setLngLat([lng, lat]).addTo(map);
  }
  const minor = () => $('map').classList.toggle('far', map.getZoom() < 4.4);
  map.on('zoom', minor); minor();

  let trees, calendar, points, recent = { areas: {} };
  try {
    const get = f => fetch('data/' + f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
    const [t, c, p] = await Promise.all([get('trees.json'), get('calendar.json'), get('sightings.json')]);
    trees = t; calendar = c.trees; points = p;
    recent = await get('recent.json').catch(() => recent);
  } catch (e) {
    $('now').innerHTML = '<h2>The sightings are still being gathered</h2><p class="note">Come back in a few minutes.</p>';
    return;
  }
  const T = trees.trees;
  const niceDate = iso => { const [y, m, d] = iso.split('-'); return `${+d} ${SHORT[+m - 1]} ${y}`; };
  $('stats').textContent = `${trees.sightings.toLocaleString('en-IN')} photo sightings of ${T.length} trees, updated ${niceDate(trees.updated)}.`;

  const entry = (sci, area) => calendar[sci][area] || {};
  const value = (sci, area, m) => { const e = entry(sci, area); return e.index ? e.index[m - 1] : null; };
  const place = () => state.area === 'India' ? 'across India' : 'in ' + AREA_NAMES[state.area];
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const runs = months => {            // [3,4,5,11] -> "Mar to May, Nov"
    if (!months || !months.length) return '';
    const out = []; let a = months[0], b = months[0];
    for (const m of months.slice(1).concat([99])) {
      if (m === b + 1) { b = m; continue; }
      out.push(a === b ? SHORT[a - 1] : `${SHORT[a - 1]} to ${SHORT[b - 1]}`); a = b = m;
    }
    return out.join(', ');
  };

  await ready;
  T.forEach((t, i) => map.addImage('f' + i, flowerImage(t.hex), { pixelRatio: 2 }));
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  map.addSource('sightings', { type: 'geojson', data: { type: 'FeatureCollection',
    features: points.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p[0], p[1]] },
      properties: { m: p[2], t: p[3], f: p[4], id: p[5], r: p[6] || 0, rot: Math.round(rand() * 72) } })) } });
  map.addLayer({ id: 'flowers', type: 'symbol', source: 'sightings', layout: {
    'icon-image': ['concat', 'f', ['to-string', ['get', 't']]], 'icon-allow-overlap': true, 'icon-ignore-placement': true,
    'icon-rotate': ['get', 'rot'], 'symbol-sort-key': ['get', 'f'],
    'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.34, 5, 0.5, 8, 0.72, 12, 1, 15, 1.3] } });
  map.on('click', 'flowers', e => {
    const p = e.features[0].properties, t = T[p.t];
    new maplibregl.Popup({ maxWidth: '250px', offset: 10 }).setLngLat(e.lngLat).setHTML(
      `<b>${t.name}</b><br><i>${t.sci}</i><br>Photographed in ${MONTHS[p.m - 1]}${p.f ? ' and tagged as flowering' : ''}.<br>` +
      `<a href="https://www.inaturalist.org/observations/${p.id}" target="_blank" rel="noopener">See the photo on iNaturalist</a>`).addTo(map);
  });
  map.on('mouseenter', 'flowers', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave', 'flowers', () => map.getCanvas().style.cursor = '');

  function drawMap() {
    const f = ['all', state.lately ? ['==', ['get', 'r'], 1] : ['==', ['get', 'm'], state.month]];
    if (state.tree !== null) f.push(['==', ['get', 't'], state.tree]);
    map.setFilter('flowers', f);
  }

  /* The wheel: one wedge per month, one flower per tree in bloom there that month. */
  const ROWS = [[60, 1], [75, 2], [90, 2], [105, 3], [120, 3], [135, 4], [150, 5]];  // room for 20; the strongest bloomers go in first
  const polar = (r, deg) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
  function drawWheel() {
    let wedges = '', rim = '';
    for (let m = 0; m < 12; m++) {
      const a0 = -105 + 30 * m, a1 = a0 + 30, on = m + 1 === state.month && !state.lately;
      const [x0, y0] = polar(48, a0), [x1, y1] = polar(160, a0), [x2, y2] = polar(160, a1), [x3, y3] = polar(48, a1);
      const out = T.map(t => ({ t, v: value(t.sci, state.area, m + 1) })).filter(r => r.v !== null && r.v >= 0.5).sort((a, b) => b.v - a.v);
      let k = 0, fl = '';
      for (const [r, n] of ROWS) for (let i = 0; i < n && k < out.length; i++, k++) {
        const [x, y] = polar(r, a0 + 30 * (i + 0.5) / n), o = out[k];
        fl += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(k * 47) % 72}) scale(${(0.2 + 0.22 * o.v).toFixed(2)})">` +
          `<use href="#fl" class="fl" fill="${o.t.hex}" color="${heart(o.t.hex)}" style="animation-delay:${m * 45 + k * 18}ms"/></g>`;
      }
      wedges += `<g class="wedge" role="radio" tabindex="${on ? 0 : -1}" aria-checked="${on}" data-m="${m + 1}" ` +
        `aria-label="${MONTHS[m]}, ${out.length} ${out.length === 1 ? 'tree' : 'trees'} in bloom">` +
        `<path d="M${x0} ${y0}L${x1} ${y1}A160 160 0 0 1 ${x2} ${y2}L${x3} ${y3}A48 48 0 0 0 ${x0} ${y0}Z"/>${fl}</g>`;
      const [lx, ly] = polar(176, a0 + 15);
      rim += `<text class="rim${on ? ' on' : ''}" x="${lx.toFixed(1)}" y="${(ly + 4.5).toFixed(1)}">${SHORT[m]}</text>`;
    }
    $('wheel').innerHTML = `<svg viewBox="-196 -196 392 392" role="radiogroup" aria-label="Month">${wedges}${rim}` +
      `<circle class="hub" r="44"/><text class="hub-month" y="4">${state.lately ? 'Now' : SHORT[state.month - 1]}</text>` +
      `<text class="hub-place" y="21">${state.area === 'India' ? 'India' : state.area}</text></svg>`;
    $('wheel').classList.toggle('pop', state.first);
    state.first = false;
  }
  const pickMonth = m => { state.month = (m + 11) % 12 + 1; state.lately = false; stop(); draw(); };
  $('wheel').addEventListener('click', e => { const w = e.target.closest('.wedge'); if (w) pickMonth(+w.dataset.m); });
  $('wheel').addEventListener('keydown', e => {
    const w = e.target.closest('.wedge'); if (!w) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); pickMonth(+w.dataset.m + step); $('wheel').querySelector('[aria-checked="true"]').focus(); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickMonth(+w.dataset.m); }
  });

  const level = v => v >= 0.8 ? ['peak', 'at its peak'] : v >= 0.5 ? ['on', 'in bloom'] : ['some', 'a few out'];
  function drawNow() {
    let html = '';
    if (state.lately) {
      const rows = (recent.areas[state.area] || []).slice(0, 14);
      html = `<h2>Photographed ${place()} since ${recent.since ? niceDate(recent.since) : 'last month'}</h2>`;
      if (!rows.length) html += '<p class="note">No fresh sightings here in the last six weeks. Turn the wheel to see a typical year instead.</p>';
      for (const [i, n] of rows) {
        const t = T[i];
        html += `<button class="tree-row" data-tree="${i}">${flower(t.hex, 34)}<span><b>${t.name}</b><small>${cap(t.colour)} flowers</small></span>` +
          `<span class="level count">${n} ${n === 1 ? 'photo' : 'photos'}</span></button>`;
      }
      if (rows.length) html += '<p class="note">These are fresh photos, so a tree can be here in leaf or in fruit. A photo tagged as flowering shows on the map either way.</p>';
    } else {
      const rows = T.map((t, i) => ({ t, i, v: value(t.sci, state.area, state.month), e: entry(t.sci, state.area) }))
        .filter(r => r.v !== null && r.v >= 0.25).sort((a, b) => b.v - a.v);
      const unknown = T.filter(t => !entry(t.sci, state.area).index).length;
      html = `<h2>${MONTHS[state.month - 1]} ${place()}</h2>`;
      if (!rows.length) html += '<p class="note">A quiet month here. Turn the wheel to find a busier one.</p>';
      for (const r of rows) {
        const [cls, word] = level(r.v);
        html += `<button class="tree-row" data-tree="${r.i}">${flower(r.t.hex, 34)}<span><b>${r.t.name}</b>` +
          `<small>${cap(r.t.colour)} flowers, peak in ${MONTHS[r.e.peak - 1]}</small></span><span class="level ${cls}">${word}</span></button>`;
      }
      if (unknown) html += `<p class="note">${unknown} of the ${T.length} trees have too few sightings here to place on the calendar yet.</p>`;
    }
    $('now').innerHTML = html;
  }

  const bead = (hex, v, max) => { const d = Math.round(4 + (max - 4) * v); return `<span class="b"><i style="width:${d}px;height:${d}px;background:${hex};` +
    `${v >= 0.5 ? `border:1.5px solid ${INK}` : 'opacity:.55'}"></i></span>`; };
  function drawYear() {
    const rows = T.map((t, i) => ({ t, i, e: entry(t.sci, state.area) })).filter(r => r.e.index).sort((a, b) => a.e.peak - b.e.peak);
    let html = `<h2>The year ${place()}</h2><div class="beads"><span></span>` +
      SHORT.map((m, i) => `<span class="m${i + 1 === state.month ? ' on' : ''}">${m[0]}</span>`).join('');
    for (const r of rows) html += `<button data-tree="${r.i}" title="${r.t.name}">${r.t.name.split(',')[0]}</button>` + r.e.index.map(v => bead(r.t.hex, v, 18)).join('');
    $('year').innerHTML = html + '</div><p class="note">A bigger bead means more of that tree in flower. Outlined beads are its bloom months.</p>';
  }

  function drawTree() {
    const t = T[state.tree], e = entry(t.sci, state.area);
    let html = `<button class="back" id="back">Back to all trees</button><div class="card"><div class="head">${flower(t.hex, 58)}<div><h2>${t.name}</h2>` +
      `<p class="sci">${t.sci}</p></div></div>`;
    if (e.index) {
      html += `<div class="strip">${e.index.map(v => bead(t.hex, v, 28)).join('')}${SHORT.map(m => `<span>${m[0]}</span>`).join('')}</div>` +
        `<p><b>Peaks in ${MONTHS[e.peak - 1]}.</b> In bloom ${runs(e.window)} ${place()}.</p>`;
      const basis = e.method === 'flowering tags' ? `${e.n_flowering.toLocaleString('en-IN')} sightings tagged as flowering`
        : `${e.n.toLocaleString('en-IN')} photos, since people mostly photograph this tree in flower`;
      html += `<p class="note">${e.borrowed_from ? `Only ${e.n} photos here so far, so this is the calendar for ${AREA_NAMES[e.borrowed_from]}.`
        : `Worked out from ${basis}, and adjusted for how many plant photos get taken each month.`}</p>`;
    } else {
      html += e.method === 'not seen here' ? `<p>Hardly anyone has photographed this tree ${place()} (${e.n || 0} photos), so it probably doesn't grow here. Try All India.</p>`
        : `<p>Too few flowering sightings here to say when it blooms yet (${e.n || 0} photos so far).</p>`;
    }
    html += `<a class="cta" target="_blank" rel="noopener" href="https://www.inaturalist.org/observations?taxon_id=${t.taxon_id}&place_id=6681&month=${state.month}">See ${MONTHS[state.month - 1]} photos</a>` +
      `<p class="note">Spotted one? Post your photo on iNaturalist and it joins this map at the next weekly update.</p></div>`;
    $('tree').innerHTML = html;
    $('back').onclick = () => { state.tree = null; draw(); };
  }

  function draw() {
    const showTree = state.tree !== null, yearTab = $('tab-year').getAttribute('aria-selected') === 'true';
    $('tree').hidden = !showTree; $('now').hidden = showTree || yearTab; $('year').hidden = showTree || !yearTab;
    $('lately').setAttribute('aria-pressed', state.lately);
    drawWheel();
    if (showTree) drawTree(); else if (yearTab) drawYear(); else drawNow();
    drawMap();
  }

  $('area').innerHTML = Object.keys(BOXES).map(a => `<option value="${a}">${AREA_NAMES[a]}</option>`).join('');
  $('area').onchange = e => { state.area = e.target.value; map.fitBounds(BOXES[state.area], { padding: 30, duration: 900 }); draw(); };
  for (const id of ['tab-now', 'tab-year']) $(id).onclick = () => {
    $('tab-now').setAttribute('aria-selected', id === 'tab-now'); $('tab-year').setAttribute('aria-selected', id === 'tab-year');
    state.tree = null; draw();
  };
  $('panel').addEventListener('click', e => { const b = e.target.closest('[data-tree]'); if (b) { state.tree = +b.dataset.tree; draw(); } });
  function stop() { if (state.playing) { clearInterval(state.playing); state.playing = null; $('play-word').textContent = 'Play the year'; $('play').querySelector('.ico').innerHTML = '&#9654;'; } }
  $('play').onclick = () => {
    if (state.playing) return stop();
    state.lately = false; $('play-word').textContent = 'Pause'; $('play').querySelector('.ico').innerHTML = '&#10073;&#10073;';
    state.playing = setInterval(() => { state.month = state.month % 12 + 1; draw(); }, 1100);
  };
  $('lately').onclick = () => {
    stop(); state.lately = !state.lately; state.tree = null;
    $('tab-now').setAttribute('aria-selected', true); $('tab-year').setAttribute('aria-selected', false); draw();
  };
  draw();
  window.bloom = { state, map, draw };
})();
