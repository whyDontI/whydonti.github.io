/* Weather now: a broad, calm picture of rain, snow, wind and tropical cyclones. Loaded only when someone turns it on.

   The drawing below knows nothing about where the numbers come from. A source is a function that takes a grid step and
   returns a promise of:
     { v: 1,
       at: ms when the weather was valid,
       cells: [[lat, lon, kind, level, wind km/h, wind from in degrees], ...]   kind: 0 dry, 1 rain, 2 snow. level: 0 to 3
       storms: [[lat, lon, name], ...] or null when the cyclone list could not be read }
   To change the provider, replace BO.weatherSource and the credits. */
window.BO = window.BO || {};
(function () {
  var R = BO.R, HOUR = 3600000, KEEP = HOUR, KEEP_LITE = 3 * HOUR, TOO_OLD = 4 * HOUR, WAIT = 10 * 60000;
  var CREDITS = [['Open-Meteo', 'https://open-meteo.com/'], ' (CC BY 4.0) and ', ['GDACS', 'https://www.gdacs.org/'], '.'];

  /* ---- The source: Open-Meteo for the grid, GDACS for cyclones ---- */
  function get(url) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 20000);
    return fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (t) { return t ? JSON.parse(t) : null; }).finally(function () { clearTimeout(timer); });
  }
  /* Rows of points, fewer towards the poles so they stay about evenly spread */
  function grid(step, across) {
    var out = [];
    for (var lat = -70, row = 0; lat <= 70; lat += step, row++) {
      for (var i = 0, n = Math.max(4, Math.round(across * Math.cos(lat * BO.RAD))); i < n; i++) out.push([lat, Math.round(((i + row % 2 / 2) * 360 / n - 180) * 10) / 10]);
    }
    return out;
  }
  var LEVEL = { 51: 1, 53: 1, 55: 2, 56: 1, 57: 2, 61: 1, 63: 2, 65: 3, 66: 1, 67: 3, 71: 1, 73: 2, 75: 3, 77: 1, 80: 1, 81: 2, 82: 3, 85: 1, 86: 3, 95: 3, 96: 3, 99: 3 };
  function isSnow(code) { return code >= 71 && code <= 77 || code === 85 || code === 86; }
  function real(n) { return typeof n === 'number' && isFinite(n); }
  function readStorms(d) {
    var out = [];
    if (d) d.features.forEach(function (f) {
      var p = f.properties, c = f.geometry.coordinates;
      if (p.eventtype !== 'TC' || String(p.iscurrent) !== 'true' || !real(c[0]) || !real(c[1])) return;
      if (Date.now() - Date.parse(p.todate + 'Z') > 2 * BO.DAY) return;
      var name = String(p.eventname || p.name || '').replace(/^tropical cyclone\s*/i, '').replace(/-\d+$/, '').replace(/[^A-Za-z .'-]/g, '').slice(0, 24).toLowerCase();
      out.push([c[1], c[0], name.charAt(0).toUpperCase() + name.slice(1)]);
    });
    return out.slice(0, 12);
  }
  BO.weatherSource = function (lite) {
    var pts = lite ? grid(14, 10) : grid(10, 15), day = function (ms) { return new Date(ms).toISOString().slice(0, 10); };
    var air = get('https://api.open-meteo.com/v1/forecast?latitude=' + pts.map(function (p) { return p[0]; }).join() + '&longitude=' + pts.map(function (p) { return p[1]; }).join() +
      '&current=weather_code,wind_speed_10m,wind_direction_10m');
    var storms = get('https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC&alertlevel=green;orange;red&fromdate=' + day(Date.now() - 35 * BO.DAY) + '&todate=' + day(Date.now() + BO.DAY))
      .then(readStorms).catch(function () { return null; });
    return Promise.all([air, storms]).then(function (got) {
      if (!Array.isArray(got[0]) || got[0].length !== pts.length) throw new Error('Unexpected answer');
      var at = 0, cells = [];
      got[0].forEach(function (g, i) {
        var c = g.current, code = c.weather_code, level = LEVEL[code] || 0;
        if (!real(code) || !real(c.wind_speed_10m) || !real(c.wind_direction_10m)) return;
        at = Math.max(at, Date.parse(c.time + 'Z') || 0);
        cells.push([pts[i][0], pts[i][1], level ? isSnow(code) ? 2 : 1 : 0, level, Math.round(c.wind_speed_10m), Math.round(c.wind_direction_10m)]);
      });
      if (!at || cells.length < pts.length / 2) throw new Error('Too little data');
      return { v: 1, at: at, cells: cells, storms: got[1] };
    });
  };

  /* ---- Drawing: at most four draw calls, all moved by the graphics chip ---- */
  var sky = { time: { value: 0 }, fat: { value: 1 }, sunDir: { value: BO.sunDir } };
  function rnd(i, k) { return BO.hash(i + 3, k + 90); }
  function many(shape, rows, parts, vertex, color) {
    var g = new THREE.InstancedBufferGeometry(); g.index = shape.index; g.setAttribute('position', shape.attributes.position); g.instanceCount = rows.length;
    var at = 0;
    Object.keys(parts).forEach(function (k) {
      var n = parts[k], a = new Float32Array(rows.length * n);
      rows.forEach(function (r, i) { for (var j = 0; j < n; j++) a[i * n + j] = r[at + j]; });
      at += n; g.setAttribute(k, new THREE.InstancedBufferAttribute(a, n));
    });
    var m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: sky,
      vertexShader: 'uniform float time, fat; uniform vec3 sunDir; varying float vA; varying vec3 vC;\n' + vertex,
      fragmentShader: 'varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC, vA); }'
    }));
    m.frustumCulled = false; m.renderOrder = 4; m.userData.color = color;
    return m;
  }
  var FALL = [
    'attribute vec3 spot; attribute vec2 info;',       // info: random number, 1 for snow
    'void main(){',
    '  vec3 n = normalize(spot), e = normalize(cross(vec3(0.0, 1.0, 0.0), n)), s = cross(n, e);',
    '  float f = fract(info.x * 7.0 - time * mix(0.6, 0.13, info.y)), w = mix(0.05, 0.13, info.y) * fat;',
    '  vec3 q = position * vec3(w, mix(0.42 * min(fat, 3.4), w, info.y), w);',
    '  q.x += info.y * sin(time * 0.7 + info.x * 40.0) * 0.35;',
    '  vec3 p = n * (100.3 + 3.2 * f + q.y) + e * q.x + s * q.z;',
    '  vec4 wp = modelMatrix * vec4(p, 1.0);',
    '  float day = smoothstep(-0.13, 0.13, dot(normalize(wp.xyz), sunDir));',
    '  vC = mix(vec3(0.62, 0.78, 0.96), vec3(1.0, 0.98, 1.0), info.y) * mix(0.85, 1.0, day);',
    '  vA = mix(0.8, 0.95, info.y) * smoothstep(0.0, 0.12, f) * smoothstep(1.0, 0.85, f);',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');
  var WIND = [
    'attribute vec3 spot; attribute vec3 way; attribute vec2 info;',       // way: where the air is going. info: random number, speed 0 to 1
    'void main(){',
    '  float f = fract(info.x + time * mix(0.05, 0.16, info.y)), len = mix(3.0, 6.0, info.y);',
    '  float a = ((f - 0.5) * 9.0 + position.x * len) / 100.0;',
    '  vec3 n = normalize(spot), p = n * cos(a) + way * sin(a), s = cross(way, n);',
    '  float thin = 1.0 - abs(position.x) * 1.7;',
    '  p = p * 104.4 + s * (position.y * 0.055 * fat * thin + sin(position.x * 5.0 + info.x * 30.0 + time * 0.6) * 0.22);',
    '  vec4 wp = modelMatrix * vec4(p, 1.0);',
    '  vC = mix(vec3(0.72, 0.68, 0.92), vec3(1.0, 0.97, 0.95), smoothstep(-0.13, 0.13, dot(normalize(wp.xyz), sunDir)));',
    '  vA = (0.4 + 0.3 * info.y) * smoothstep(0.0, 0.25, f) * smoothstep(1.0, 0.75, f);',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');

  var X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function near(lat, lon, i, wide) { return BO.onGlobe(Math.max(-85, Math.min(85, lat + (rnd(i, 1) - 0.5) * wide)), lon + (rnd(i, 2) - 0.5) * wide / Math.cos(lat * BO.RAD), 1, X); }

  function buildFall(cells, lite) {
    var rows = [], i = 0;
    cells.forEach(function (c) {
      if (!c[2]) return;
      for (var k = 0, n = [0, 7, 12, 18][c[3]] * (lite ? 0.7 : 1); k < n; k++) { i++; var p = near(c[0], c[1], i, 7); rows.push([p.x, p.y, p.z, rnd(i, 3), c[2] - 1]); }
    });
    return rows.length ? many(new THREE.IcosahedronGeometry(1, 0), rows, { spot: 3, info: 2 }, FALL) : null;
  }
  function buildWind(cells, lite) {
    var rows = [], i = 0;
    cells.forEach(function (c) {
      if (c[4] < 18) return;
      for (var k = 0, n = lite ? 1 : c[4] > 40 ? 3 : 2; k < n; k++) {
        i++; var p = near(c[0], c[1], i + 5000, 9), to = (c[5] + 180) * BO.RAD;
        Y.crossVectors(UP, p).normalize(); Z.crossVectors(p, Y);
        Y.multiplyScalar(Math.sin(to)).addScaledVector(Z, Math.cos(to));
        rows.push([p.x, p.y, p.z, Y.x, Y.y, Y.z, rnd(i, 4), Math.min(1, c[4] / 70)]);
      }
    });
    return rows.length ? many(new THREE.PlaneGeometry(1, 1, 8, 1), rows, { spot: 3, way: 3, info: 2 }, WIND) : null;
  }
  /* Cloud colours that stay readable on the night side */
  function moonlit(lit, alpha) { var m = BO.cozyMaterial({ alpha: alpha, model: true }); m.uniforms.lit.value = lit; return m; }
  function buildRainClouds(cells, lite) {
    var spots = [], i = 0;
    cells.forEach(function (c) { if (c[2]) for (var k = 0; k < (lite ? 2 : 3); k++) { i++; spots.push([near(c[0], c[1], i + 9000, 7).clone(), 0.9 + rnd(i, 5) * 0.7, c[2] === 2 ? '#dfe2f2' : '#a9b0cc', rnd(i, 6) * 6]); } });
    if (!spots.length) return null;
    var geo = BO.mergeGeos([[0, 0, 0, 1], [1.2, -0.1, 0.3, 0.8], [-1.2, -0.12, -0.2, 0.75]].map(function (q) {
      var g = new THREE.IcosahedronGeometry(1, 0); g.scale(q[3] * 1.5, q[3] * 0.6, q[3] * 1.1); g.translate(q[0], q[1], q[2]); return { geo: g, color: [1, 1, 1] };
    }));
    var m = new THREE.InstancedMesh(geo, moonlit(0.5, 0.9), spots.length), o = new THREE.Object3D(), spin = new THREE.Quaternion(), tint = new THREE.Color();
    spots.forEach(function (s, k) {
      o.position.copy(s[0]).multiplyScalar(R + 3.7); o.quaternion.setFromUnitVectors(UP, s[0]).multiply(spin.setFromAxisAngle(UP, s[3])); o.scale.setScalar(s[1]);
      o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, tint.set(s[2]));
    });
    m.frustumCulled = false; m.renderOrder = 3;
    return m;
  }
  /* A flat swirl with three arms. North of the equator storms turn counterclockwise, south of it clockwise */
  function swirl() {
    var pos = [], col = [], glow = [];
    function at(r, a, w) { return [Math.cos(a) * (r + w), 0.5 - r * 0.09, Math.sin(a) * (r + w)]; }
    for (var arm = 0; arm < 3; arm++) for (var i = 0; i < 12; i++) {
      var q = [i, i + 1].map(function (k) { var t = k / 12, r = 0.9 + t * 4.6, a = arm * 2.0944 + t * 3.4, w = 0.75 * (1 - t) + 0.06; return [at(r, a, -w), at(r, a, w)]; });
      [q[0][0], q[0][1], q[1][0], q[1][0], q[0][1], q[1][1]].forEach(function (v) { pos.push(v[0], v[1], v[2]); col.push(1, 0.98, 0.99); glow.push(0.05); });
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
    g.computeVertexNormals();
    return g;
  }
  function buildStorms(storms) {
    if (!storms || !storms.length) return null;
    var mat = moonlit(0.85, 0.92); mat.side = THREE.DoubleSide;
    var m = new THREE.InstancedMesh(swirl(), mat, storms.length); m.frustumCulled = false; m.renderOrder = 5;
    return m;
  }

  /* ---- The layer ---- */
  var failedAt = 0;           // kept when the layer is turned off and on again, so nobody can hammer the source
  BO.weather = function (ctx) {
    var group = new THREE.Group(), data = null, say = null, on = false, busy = false, checkAt = 0, clock = 0, swirls = null, tags = [], shown = '', o = new THREE.Object3D(), turn = new THREE.Quaternion();
    try { data = JSON.parse(localStorage.getItem('bo-weather')); if (!data || data.v !== 1 || !Array.isArray(data.cells)) data = null; } catch (err) { data = null; }

    function clear() {
      group.children.slice().forEach(function (m) { group.remove(m); m.geometry.dispose(); m.material.dispose(); if (m.dispose) m.dispose(); });
      tags.forEach(function (t) { t.el.remove(); }); tags = []; swirls = null;
    }
    function build() {
      clear();
      if (!data) return;
      swirls = buildStorms(data.storms);
      [buildRainClouds(data.cells, BO.lite), buildFall(data.cells, BO.lite), buildWind(data.cells, BO.lite), swirls].forEach(function (m) { if (m) group.add(m); });
      (data.storms || []).forEach(function (s) {
        var el = document.createElement('div'); el.className = 'storm-tag'; el.textContent = 'Cyclone' + (s[2] ? ' ' + s[2] : '');
        document.getElementById('scene').after(el);
        tags.push({ el: el, at: BO.onGlobe(s[0], s[1], R + 4.4, new THREE.Vector3()), south: s[0] < 0 });
      });
      ctx.wake();
    }
    /* What to tell the visitor right now. Nothing old is ever drawn as if it were current */
    function usable() { return data && Date.now() - data.at < TOO_OLD; }
    function isNow() { return ctx.live() || Math.abs(ctx.now() - Date.now()) < HOUR / 2; }
    function tell() {
      var key = [usable(), isNow(), busy, data && data.at, failedAt].join();
      if (key === shown || !say) return;
      shown = key;
      if (!usable()) { if (busy) say('Loading…'); else say('Weather isn’t available right now. Try again in a while.'); return; }
      if (!isNow()) { say('Weather only shows the present. Go back to live to see it.'); return; }
      var t = new Date(data.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }), n = data.storms && data.storms.length;
      say.apply(null, ['A broad picture from ' + data.cells.length + ' places at ' + t + ', not for safety decisions. ' +
        (!data.storms ? 'The cyclone list isn’t available right now. ' : n ? '' : 'No tropical cyclones are listed right now. ') + 'Data: '].concat(CREDITS));
    }
    function refresh() {
      var fresh = data && Date.now() - (data.got || 0) < (BO.lite ? KEEP_LITE : KEEP) && Date.now() >= (data.got || 0);
      if (!on || busy || document.hidden || fresh || Date.now() - failedAt < WAIT) return;
      busy = true; tell();
      BO.weatherSource(BO.lite).then(function (d) {
        d.got = Date.now(); data = d; failedAt = 0;
        try { localStorage.setItem('bo-weather', JSON.stringify(d)); } catch (err) {}
        if (on) build();
      }).catch(function () { failedAt = Date.now(); }).then(function () { busy = false; shown = ''; if (on) tell(); });
    }
    return {
      group: group,
      start: function (status) { say = status; on = true; shown = ''; if (usable()) build(); refresh(); tell(); },
      stop: function () { on = false; say = null; clear(); },
      frame: function (dt) {
        clock += dt; if (clock > checkAt) { checkAt = clock + 5; refresh(); tell(); }
        group.visible = !!(usable() && isNow());
        if (group.visible) {
          if (!ctx.still) sky.time.value = clock % 3600;
          sky.fat.value = Math.max(1, Math.min(5.5, (ctx.camera.position.length() - R) / 42));
          if (swirls) {
            tags.forEach(function (t, i) {
              o.position.copy(t.at); X.copy(t.at).normalize();
              o.quaternion.setFromUnitVectors(UP, X).multiply(turn.setFromAxisAngle(UP, (t.south ? -1 : 1) * sky.time.value * 0.16));
              o.scale.set(t.south ? -1 : 1, 1, 1); o.updateMatrix(); swirls.setMatrixAt(i, o.matrix);
            });
            swirls.instanceMatrix.needsUpdate = true;
          }
        }
        tags.forEach(function (t) {
          var p = group.visible && ctx.project(ctx.globe.localToWorld(X.copy(t.at)), 1);
          t.el.hidden = !p;
          if (p) t.el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + (p.y + 12 + p.r * 2).toFixed(1) + 'px) translate(-50%,0)';
        });
      }
    };
  };
})();
