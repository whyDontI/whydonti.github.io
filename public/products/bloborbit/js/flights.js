/* Flights now: tiny toy planes around a few big cities. Loaded only when someone turns it on.
   Positions come from adsb.lol through our own small helper (workers/bloborbit-flights), which answers
     { v: 1, area, at: ms, planes: [[lat, lon, direction, km/h, metres, callsign, country code, position age in s], ...] }
   with the planes in a well mixed order, so the first part of the list is an even sample. */
window.BO = window.BO || {};
(function () {
  var R = BO.R, MIN = 60000, GONE = 15 * MIN;
  var FROM = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8787/v1/' : 'https://bloborbit-flights.nikhilbuilds.workers.dev/v1/';
  var CREDIT = ['Data: ', ['adsb.lol', 'https://www.adsb.lol/'], ' (', ['ODbL', 'https://opendatacommons.org/licenses/odbl/1-0/'], ').'];
  /* Keep in step with AREAS in workers/bloborbit-flights/index.js */
  var AREAS = {
    london: ['London', 51.5, -0.5], frankfurt: ['Frankfurt', 50, 8.5], madrid: ['Madrid', 40.4, -3.6], rome: ['Rome', 42, 12.5], stockholm: ['Stockholm', 59.5, 18], istanbul: ['Istanbul', 41, 29],
    reykjavik: ['Reykjavik', 64, -22], cairo: ['Cairo', 30, 31.4], dubai: ['Dubai', 25, 55], delhi: ['Delhi', 28.5, 77], mumbai: ['Mumbai', 19, 73], bengaluru: ['Bengaluru', 13, 77.6],
    bangkok: ['Bangkok', 13.7, 100.7], singapore: ['Singapore', 1.3, 104], hongkong: ['Hong Kong', 22.3, 114], shanghai: ['Shanghai', 31, 121.5], tokyo: ['Tokyo', 35.6, 139.8], sydney: ['Sydney', -33.9, 151],
    melbourne: ['Melbourne', -37.7, 145], auckland: ['Auckland', -37, 174.8], johannesburg: ['Johannesburg', -26, 28], nairobi: ['Nairobi', -1.3, 36.9], saopaulo: ['São Paulo', -23.5, -46.5],
    buenosaires: ['Buenos Aires', -34.8, -58.5], bogota: ['Bogotá', 4.7, -74.1], mexicocity: ['Mexico City', 19.4, -99], miami: ['Miami', 25.8, -80.3], newyork: ['New York', 40.7, -73.8],
    chicago: ['Chicago', 42, -87.9], dallas: ['Dallas', 32.9, -97], denver: ['Denver', 39.8, -104.7], losangeles: ['Los Angeles', 34, -118.3], seattle: ['Seattle', 47.4, -122.3],
    anchorage: ['Anchorage', 61.2, -150], honolulu: ['Honolulu', 21.3, -157.9]
  };
  var IDS = Object.keys(AREAS);
  IDS.forEach(function (id) { AREAS[id].dir = BO.onGlobe(AREAS[id][1], AREAS[id][2], 1, new THREE.Vector3()); });

  /* Kept while the page is open: area id -> { at, got, planes } and when a failed area may be tried again */
  var kept = {}, tryAt = {};

  function read(d) {
    if (!d || d.v !== 1 || !Array.isArray(d.planes) || !isFinite(d.at)) throw new Error('Unexpected answer');
    return { at: d.at, got: Date.now(), planes: d.planes.filter(function (p) {
      return Array.isArray(p) && [0, 1, 2, 3, 4, 7].every(function (i) { return typeof p[i] === 'number' && isFinite(p[i]); });
    }).slice(0, 200).map(function (p) {
      return { lat: p[0], lon: p[1], way: p[2], kmh: p[3], m: p[4], name: String(p[5]).slice(0, 8), land: /^[A-Z]{2}$/.test(p[6]) ? p[6] : '', at: d.at - p[7] * 1000 };
    }) };
  }
  function get(id) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 15000);
    return fetch(FROM + id, { signal: ctl.signal, credentials: 'omit' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(read).finally(function () { clearTimeout(timer); });
  }

  function buildPlane() {
    function box(w, h, d, x, y, z, color, turn) { var g = new THREE.BoxGeometry(w, h, d); if (turn) g.rotateY(turn); g.translate(x, y, z); return { geo: g, color: BO.rgb(color), glow: 0.25 }; }
    return BO.mergeGeos([
      box(0.17, 0.19, 1.5, 0, 0, 0, '#fff6ea'), box(0.12, 0.13, 0.22, 0, -0.01, 0.84, '#ffb36b'),
      box(0.8, 0.05, 0.27, -0.42, 0, 0.02, '#ffd9ae', -0.42), box(0.8, 0.05, 0.27, 0.42, 0, 0.02, '#ffd9ae', 0.42),
      box(0.42, 0.05, 0.15, 0, 0.03, -0.68, '#f2e4da'), box(0.05, 0.34, 0.24, 0, 0.22, -0.64, '#e8746a')
    ]);
  }

  BO.flights = function (ctx) {
    var group = new THREE.Group(), say = null, on = false, busy = 0, clock = 0, checkAt = 0, areas = [], list = [], mesh = null, movedAt = -9, blend = 0, shown = '', chosen = null;
    var mat = BO.cozyMaterial({ model: true }); mat.uniforms.lit.value = 0.92;
    var X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), W = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), S = new THREE.Vector3();
    var card = document.createElement('div'); card.className = 'card plane-card'; card.hidden = true; card.setAttribute('role', 'status');

    /* The areas worth showing: near the chosen place, or else what the camera is looking at */
    function pick() {
      var most = BO.lite ? 1 : 3, middle, far;
      if (ctx.state.spot) { middle = BO.onGlobe(ctx.state.spot.lat, ctx.state.spot.lon, 1, X); far = 0.2; }
      else {
        /* Where the middle of the picture meets the ground, or the nearest point to it */
        ctx.camera.getWorldDirection(Y); Z.copy(ctx.camera.position);
        var b = Y.dot(Z), q = b * b - Z.lengthSq() + R * R;
        Z.addScaledVector(Y, q > 0 ? -b - Math.sqrt(q) : -b).normalize();
        middle = ctx.globe.worldToLocal(Z.multiplyScalar(R)).normalize(); X.copy(middle); middle = X;
        far = Math.min(0.95, Math.max(0.3, Math.acos(R / ctx.camera.position.length()) - 0.2));
      }
      var near = IDS.map(function (id) { return [AREAS[id].dir.angleTo(middle), id]; }).filter(function (a) { return a[0] < far; }).sort(function (a, b) { return a[0] - b[0]; });
      /* Stay with what is already there for as long as it is in reach */
      var stay = areas.filter(function (id) { return near.some(function (a) { return a[1] === id && a[0] < far * 0.6; }); });
      near.forEach(function (a) { if (stay.length < most && stay.indexOf(a[1]) < 0) stay.push(a[1]); });
      return stay.slice(0, most);
    }
    function isNow() { return ctx.live() || Math.abs(ctx.now() - Date.now()) < 5 * MIN; }
    function names(ids) { var n = ids.map(function (id) { return AREAS[id][0]; }); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; }
    function clock24(ms) { return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }

    function tell() {
      var have = areas.filter(function (id) { return kept[id] && Date.now() - kept[id].at < GONE; });
      var key = [isNow(), busy > 0, areas.join(), have.map(function (id) { return id + kept[id].at; }).join(), list.length].join('|');
      if (key === shown || !say) return;
      shown = key;
      if (!isNow()) return say('Flights only show the present. Go back to live to see them.');
      if (!areas.length) return say(ctx.state.spot ? 'There is no flight area near this place.' : 'No flight area here. Turn the Earth towards a big city, or pick one with the place button.');
      if (!have.length) return say(busy ? 'Loading…' : 'Flights aren’t available right now. Everything else still works.');
      if (!list.length) return say.apply(null, ['No flights to show around ' + names(have) + ' right now. '].concat(CREDIT));
      say.apply(null, ['Some of the flights around ' + names(have) + ', from ' + clock24(Math.min.apply(null, have.map(function (id) { return kept[id].at; }))) + '. Tap a plane for details. '].concat(CREDIT));
    }

    /* Everything in reach, taking turns between the areas so a shorter list is still fair to each */
    function gather() {
      var old = {}, ids = areas.filter(function (id) { return kept[id]; }), i;
      list.forEach(function (p) { old[p.name] = p; }); list = [];
      for (i = 0; i < 200; i++) ids.forEach(function (id) {
        var p = kept[id].planes[i]; if (!p || Date.now() - p.at > GONE || list.some(function (q) { return q.name === p.name; })) return;
        p.pos = p.pos || new THREE.Vector3(); p.dir = p.dir || new THREE.Vector3();
        if (old[p.name] && old[p.name] !== p) { p.from = old[p.name].pos.clone(); }
        list.push(p);
      });
      if (chosen) chosen = list.filter(function (p) { return p.name === chosen.name; })[0] || null;
      if (!mesh) { mesh = new THREE.InstancedMesh(buildPlane(), mat, 600); mesh.frustumCulled = false; group.add(mesh); }
      blend = 0; movedAt = -9; ctx.wake();
    }
    function look() {
      if (!on || document.hidden || !isNow()) return;
      var next = pick(), changed = next.join() !== areas.join(), every = (BO.lite ? 10 : 5) * MIN;
      areas = next;
      areas.forEach(function (id) {
        if (kept[id] && Date.now() - kept[id].got < every || Date.now() < (tryAt[id] || 0)) return;
        tryAt[id] = Date.now() + (BO.lite ? 10 : 5) * MIN;           // one try, then leave it alone for a while, whatever happens
        busy++;
        get(id).then(function (d) { kept[id] = d; }, function () {}).then(function () { busy--; if (on) { gather(); tell(); } });
      });
      if (changed) gather();
    }

    /* Carry each plane along its course at its last known speed */
    function place(p, t) {
      var a = p.lat * BO.RAD, d = p.kmh / 3600000 * Math.min(GONE, Math.max(0, t - p.at)) / BO.EARTH_KM, w = p.way * BO.RAD;
      BO.onGlobe(p.lat, p.lon, 1, X); Y.crossVectors(UP, X).normalize(); Z.crossVectors(X, Y);
      W.copy(Y).multiplyScalar(Math.sin(w)).addScaledVector(Z, Math.cos(w));
      p.pos.copy(X).multiplyScalar(Math.cos(d)).addScaledVector(W, Math.sin(d)); p.dir.copy(W).multiplyScalar(Math.cos(d)).addScaledVector(X, -Math.sin(d));
      p.pos.multiplyScalar(R + 1.3 + Math.min(13000, p.m) / 13000 * 2.6);
      if (p.from) { if (blend >= 1) p.from = null; else p.pos.lerp(p.from, 1 - blend); }
    }
    function drawCard() {
      var p = chosen && group.visible && ctx.project(ctx.globe.localToWorld(W.copy(chosen.pos)), 0.8);
      card.hidden = !p;
      if (!p) return;
      var w = card.offsetWidth / 2 + 10, x = Math.max(w, Math.min(window.innerWidth - w, p.x)), above = p.y > card.offsetHeight + 90;
      card.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (p.y + (above ? -16 : 16)).toFixed(1) + 'px) translate(-50%,' + (above ? '-100%' : '0') + ')';
    }
    function fillCard() {
      card.textContent = '';
      var land = '', min = Math.round((Date.now() - chosen.at) / MIN);
      try { land = chosen.land && new Intl.DisplayNames(undefined, { type: 'region' }).of(chosen.land); } catch (err) {}
      [['b', 'Flight ' + chosen.name], ['span', chosen.m.toLocaleString() + ' m high, ' + chosen.kmh + ' km/h'], ['span', land ? 'Registered: ' + land : ''], ['span', 'Position from ' + (min < 1 ? 'under a minute ago' : min + (min === 1 ? ' minute ago' : ' minutes ago'))]].forEach(function (r) {
        if (!r[1]) return;
        var el = document.createElement(r[0]); el.textContent = r[1]; card.appendChild(el);
      });
    }

    return {
      group: group,
      start: function (status) { say = status; on = true; shown = ''; document.getElementById('scene').after(card); look(); gather(); tell(); },
      stop: function () { on = false; say = null; chosen = null; card.remove(); if (mesh) { group.remove(mesh); mesh.geometry.dispose(); mesh.dispose(); mesh = null; } mat.dispose(); },
      frame: function (dt) {
        clock += dt;
        if (clock > checkAt) { checkAt = clock + 4; look(); tell(); if (chosen) fillCard(); }
        group.visible = isNow();
        if (!mesh || !group.visible) { card.hidden = true; return; }
        /* Far away a few larger planes read better than a swarm */
        var up = ctx.camera.position.length() - R, size = Math.max(0.35, Math.min(1.25, up / 130)), per = up > 170 ? 22 : up > 90 ? 45 : up > 55 ? 80 : 150;
        if (BO.lite) per = Math.min(per, 80);
        if (blend < 1) blend = ctx.still ? 1 : Math.min(1, blend + dt / 3);
        if (blend < 1 || clock - movedAt > 0.5 || Math.abs(size - S.x) > 0.01) {
          movedAt = clock; S.setScalar(size);
          var t = Date.now(), n = Math.min(list.length, per * Math.max(1, areas.length)), k = 0;
          for (var i = 0; i < n; i++) {
            var p = list[i]; if (t - p.at > GONE) continue;
            place(p, t); Y.copy(p.pos).normalize(); X.crossVectors(Y, p.dir).normalize(); Z.crossVectors(X, Y);
            M.makeBasis(X, Y, Z).scale(S).setPosition(p.pos); mesh.setMatrixAt(k++, M); p.drawn = true;
          }
          for (; i < list.length; i++) list[i].drawn = false;
          mesh.count = k; mesh.instanceMatrix.needsUpdate = true;
          if (chosen && (!chosen.drawn || t - chosen.at > GONE)) chosen = null;
        }
        drawCard();
      },
      tap: function (x, y, finger) {
        var best = null, near = finger ? 26 : 16;
        if (group.visible) list.forEach(function (p) {
          if (!p.drawn) return;
          var at = ctx.project(ctx.globe.localToWorld(W.copy(p.pos)), 0.8), d = at ? Math.hypot(at.x - x, at.y - y) : 1e9;
          if (d < near) { near = d; best = p; }
        });
        var had = chosen; chosen = best;
        if (best) { fillCard(); drawCard(); ctx.wake(); return true; }
        if (had) { card.hidden = true; return true; }          // the first tap elsewhere only closes the card
        return false;
      }
    };
  };
})();
