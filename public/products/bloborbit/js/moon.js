/* A visit to the Moon, fetched the first time someone goes there. The camera flies over, and the same gestures turn the Moon.
   Four real landing sites stand where they really are. Nothing here is live and nothing moves, because no rover on the Moon shares its position.
   Places: Apollo 11 from NASA NSSDCA, Statio Shiv Shakti from the IAU and USGS gazetteer, Chang'e 4 and the parked Lunokhod 1 from the LROC team. */
window.BO = window.BO || {};
(function () {
  var RAD = Math.PI / 180, SIZE = 20, V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var SITES = [
    { id: 'apollo', name: 'Apollo 11', lat: 0.67416, lon: 23.47314, when: 'United States, July 1969', text: 'The first people on the Moon. Neil Armstrong and Buzz Aldrin landed here, and the lower half of their lander is still standing.' },
    { id: 'vikram', name: 'Chandrayaan-3', lat: -69.373, lon: 32.319, when: 'India, 23 August 2023', text: 'The first landing near the south pole, which is about 600 km further on. The spot is called Statio Shiv Shakti. The Vikram lander and the little Pragyan rover are asleep now.' },
    { id: 'yutu', name: 'Yutu-2', lat: -45.4561, lon: 177.5885, when: 'China, 3 January 2019', text: 'The first rover on the far side, which never faces the Earth. It has hardly moved since March 2024. Last reported working in April 2026.' },
    { id: 'lunokhod', name: 'Lunokhod 1', lat: 38.315, lon: -35.008, when: 'Soviet Union, November 1970', text: 'The first rover on another world. People on Earth drove it for about ten months and 10.5 km. It is parked where it stopped.' }
  ];
  /* The big dark plains you can see from the Earth: latitude, longitude, size in degrees */
  var SEAS = [[33, -16, 19], [28, 17, 11], [9, 31, 13], [17, 59, 8], [18, -57, 17], [-3, -44, 13], [-21, -16, 11], [-24, -39, 7], [-8, 51, 10], [-15, 35, 6], [13, 4, 5], [56, 0, 6], [57, -30, 6], [27, 148, 5], [-34, 163, 6]];
  function spot(lat, lon) { return V(Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)); }
  SITES.forEach(function (s) { s.dir = spot(s.lat, s.lon); });

  /* ---- Shapes: up is +Y, about 1 across ---- */
  function put(g, color, x, y, z, glow) { g.translate(x || 0, y || 0, z || 0); return { geo: g, color: BO.rgb(color), glow: glow || 0 }; }
  function box(w, h, d, color, x, y, z, glow) { return put(new THREE.BoxGeometry(w, h, d), color, x, y, z, glow); }
  function drum(a, b, h, n, color, x, y, z, turn, glow) { var g = new THREE.CylinderGeometry(a, b, h, n); if (turn) g.rotateZ(Math.PI / 2); return put(g, color, x, y, z, glow); }
  function legs(p, far, top, color) {
    [0, 1, 2, 3].forEach(function (i) {
      var a = i * Math.PI / 2 + Math.PI / 4, g = new THREE.CylinderGeometry(0.035, 0.035, top * 1.25, 5); g.rotateZ(0.6); g.translate(far * 0.78, top * 0.5, 0); g.rotateY(a);
      p.push(put(g, color), drum(0.12, 0.14, 0.05, 7, color, Math.cos(a) * far, 0.03, -Math.sin(a) * far));
    });
  }
  function wheels(p, n, wide, long, size, x, z) {
    for (var i = 0; i < n; i++) [-1, 1].forEach(function (s) { p.push(drum(size, size, 0.08, 9, '#6f6880', x + s * wide, size, z + (i / (n - 1) - 0.5) * long, true)); });
  }
  var MODEL = {
    apollo: function () {
      var p = [drum(0.42, 0.42, 0.3, 8, '#e3a94a', 0, 0.42, 0), drum(0.3, 0.38, 0.08, 8, '#8d8399', 0, 0.61, 0), drum(0.1, 0.2, 0.18, 8, '#6f6880', 0, 0.2, 0), box(0.2, 0.05, 0.3, '#fff3e0', 0, 0.68, 0), box(0.22, 0.12, 0.16, '#dcd3e6', 0.95, 0.08, 0.35)];
      legs(p, 0.78, 0.5, '#d9c9b0');
      [0.12, 0.24, 0.36, 0.48].forEach(function (y) { p.push(box(0.2, 0.025, 0.03, '#fff3e0', 0, y, 0.47 + (0.5 - y) * 0.55)); });
      return p;
    },
    vikram: function () {
      var p = [box(0.62, 0.36, 0.56, '#f0b052', -0.2, 0.5, 0), box(0.54, 0.3, 0.04, '#3f6fa8', -0.2, 0.52, 0.3), box(0.04, 0.3, 0.46, '#3f6fa8', -0.53, 0.52, 0), box(0.4, 0.06, 0.36, '#fff3e0', -0.2, 0.71, 0), drum(0.02, 0.02, 0.3, 5, '#fff3e0', -0.32, 0.86, -0.1)], q = [];
      legs(q, 0.56, 0.42, '#d9c9b0'); q.forEach(function (o) { o.geo.translate(-0.2, 0, 0); p.push(o); });
      var ramp = new THREE.BoxGeometry(0.42, 0.03, 0.24); ramp.rotateZ(-0.62); p.push(put(ramp, '#b9a9cf', 0.28, 0.2, 0));
      /* Pragyan, with its panel up */
      p.push(box(0.3, 0.1, 0.34, '#f0b052', 0.8, 0.2, 0.05)); var panel = new THREE.BoxGeometry(0.03, 0.32, 0.34); panel.rotateZ(-0.25); p.push(put(panel, '#3f6fa8', 0.98, 0.38, 0.05)); wheels(p, 3, 0.18, 0.36, 0.08, 0.8, 0.05);
      /* A ring of small warm lights, so it is easy to find */
      for (var i = 0; i < 14; i++) p.push(put(new THREE.IcosahedronGeometry(0.07, 0), i % 2 ? '#ff9a3d' : '#ffd070', 0.12 + Math.cos(i * 0.4488) * 1.2, 0.06, Math.sin(i * 0.4488) * 1.05, 0.9));
      return p;
    },
    yutu: function () {
      var p = [box(0.44, 0.24, 0.6, '#f0b052', 0, 0.36, 0), box(0.4, 0.05, 0.56, '#fff3e0', 0, 0.5, 0), drum(0.03, 0.04, 0.44, 5, '#dcd3e6', 0, 0.72, 0.2), box(0.3, 0.09, 0.08, '#fff3e0', 0, 0.95, 0.2)];
      [-1, 1].forEach(function (s) { var g = new THREE.BoxGeometry(0.5, 0.03, 0.52); g.rotateZ(s * 0.22); p.push(put(g, '#3f6fa8', s * 0.5, 0.55, 0), box(0.07, 0.16, 0.06, '#fff3e0', s * 0.1, 1.05, 0.2), box(0.05, 0.04, 0.02, '#2b2440', s * 0.09, 0.95, 0.25)); });   // the two cameras, a little like ears
      wheels(p, 3, 0.3, 0.68, 0.13, 0, 0); return p;
    },
    lunokhod: function () {
      var lid = new THREE.CylinderGeometry(0.46, 0.46, 0.06, 12), p = [drum(0.46, 0.32, 0.36, 12, '#cfd3dc', 0, 0.46, 0), drum(0.4, 0.4, 0.03, 12, '#8d8399', 0, 0.65, 0)];
      lid.rotateX(1.15); p.push(put(lid, '#3f6fa8', 0, 0.92, -0.58));
      [-1, 1].forEach(function (s) { p.push(drum(0.07, 0.07, 0.1, 8, '#fff3e0', s * 0.12, 0.52, 0.42), put(new THREE.IcosahedronGeometry(0.05, 0), '#2b2440', s * 0.12, 0.52, 0.5)); });
      p.push(drum(0.02, 0.05, 0.34, 5, '#ffe2ae', 0.28, 0.76, 0.28)); wheels(p, 4, 0.42, 0.86, 0.13, 0, 0); return p;
    }
  };
  /* The Moon again, rounder, with its seas, and with room kept for the sites */
  function ground() {
    var g = new THREE.IcosahedronGeometry(1, 9), a = g.attributes.position.array, parts = [], light = [], dark = [], i, k;
    var seas = SEAS.map(function (s) { return [spot(s[0], s[1]), Math.cos(s[2] * RAD)]; });
    for (i = 0; i < a.length; i += 9) {
      var mid = V((a[i] + a[i + 3] + a[i + 6]) / 3, (a[i + 1] + a[i + 4] + a[i + 7]) / 3, (a[i + 2] + a[i + 5] + a[i + 8]) / 3).normalize();
      var to = seas.some(function (s) { return s[0].dot(mid) > s[1]; }) ? dark : light;
      for (k = 0; k < 9; k++) to.push(a[i + k]);
    }
    [[light, '#f3e8d8'], [dark, '#cbbcc4']].forEach(function (d) { var q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(d[0], 3)); parts.push(put(q, d[1])); });
    for (i = 0; i < 90; i++) {
      var y = 1 - (i + 0.5) / 45, w = i * 2.4, n = V(Math.cos(w) * Math.sqrt(1 - y * y), y, Math.sin(w) * Math.sqrt(1 - y * y)), r = 0.02 + Math.pow(BO.hash(i, 7), 3) * 0.1;
      if (n.y > 0.93 || SITES.some(function (s) { return s.dir.angleTo(n) < 0.16 + r; })) continue;
      var c = new THREE.CylinderGeometry(r * 0.85, r * 1.1, 0.012, 9); c.translate(0, 1.001 - r * r / 2, 0); c.applyMatrix4(turnTo(n)); parts.push(put(c, i % 3 ? '#ddcfcd' : '#c2b2c0'));
    }
    return BO.mergeGeos(parts);
  }
  /* Up is away from the Moon, and the front faces south, where the camera comes in from */
  function turnTo(n) {
    var z = V(0, -1, 0); z.addScaledVector(n, -z.dot(n)).normalize();
    return new THREE.Matrix4().makeBasis(V().crossVectors(n, z), n, z);
  }

  var CSS = '.on-moon .bar{visibility:hidden!important}.moon-bar{position:absolute;z-index:3;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(620px,calc(100vw - 24px));padding:12px 14px;transition:opacity .6s ease,visibility .6s}' +
    '.moon-bar h2{margin:0}.moon-bar p{margin-top:2px}.moon-bar .when{color:var(--amber);font-weight:700}.moon-bar .row{margin-top:10px;gap:8px;display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr))}.moon-bar .row .pill{min-height:44px;padding:0 12px}' +
    '@media (max-height:480px) and (min-width:560px){.moon-bar{left:var(--side);transform:none;width:300px}}' +   // a phone held sideways
    '.quiet .moon-bar.idle:not(:focus-within),.ambient .moon-bar{opacity:0;visibility:hidden}';

  /* ctx: what the layers get. toys: { luna, mesh, aim(ms) }. home(): fly back to the Earth */
  BO.moonVisit = function (ctx, toys, home, makeRoom) {
    var rig = ctx.rig, luna = toys.luna, still = ctx.still, group = new THREE.Group(), here = false, seen = V();
    toys.mesh.geometry.dispose(); toys.mesh.geometry = ground();
    var mat = toys.paint; group.visible = false; group.matrixAutoUpdate = false; toys.group.add(group);
    SITES.forEach(function (s) {
      var g = BO.mergeGeos(MODEL[s.id]()); g.scale(0.115, 0.115, 0.115); g.translate(0, 0.999, 0); g.applyMatrix4(turnTo(s.dir));
      s.mesh = new THREE.Mesh(g, mat); group.add(s.mesh);
    });

    /* ---- The camera, with the same feel as roaming over the Earth ---- */
    var at = { lat: 0, lon: 0, dist: 60, toLat: 0, toLon: 0, toDist: 60, slow: false }, X = V(), Y = V(), Z = V(), U = V(), E = V(), N = V(), mid = V(), M = new THREE.Matrix4(), S = V();
    /* Far enough for the whole Moon and the two astronauts to fit above the card */
    function beside() { return window.innerHeight <= 480 && window.innerWidth >= 560; }
    function rest() { var free = beside() ? 0.95 : Math.max(0.4, 1 - (bar.offsetHeight + 30) / window.innerHeight); return Math.min(300, SIZE * 1.42 / Math.sin(Math.atan(Math.tan(rig.cam.fov * RAD / 2) * Math.min(free, rig.cam.aspect * 1.12)))) - SIZE; }
    function tilt(d) { var t = Math.max(0, Math.min(1, (d / SIZE - 1) / 1.6)); return 0.66 + (Math.PI / 2 - 0.66) * t * t * (3 - 2 * t); }
    function axes() {
      ctx.globe.updateMatrixWorld(); toys.aim(ctx.now());
      Y.copy(luna.up); Z.copy(luna.f); X.crossVectors(Y, Z); mid.copy(luna.pos);
      M.makeBasis(X, Y, Z).scale(S.setScalar(luna.s * luna.big)).setPosition(mid); group.matrix.copy(M); group.matrixWorldNeedsUpdate = true;
      [X, Y, Z].forEach(function (v) { v.transformDirection(ctx.globe.matrixWorld); }); ctx.globe.localToWorld(mid);
    }
    function out(d, to) { return to.copy(X).multiplyScalar(d.x).addScaledVector(Y, d.y).addScaledVector(Z, d.z); }
    var guide = {
      vx: 0, vy: 0,
      push: function (dx, dy) {
        var k = 2 * at.toDist * Math.tan(rig.cam.fov * RAD / 2) / rig.el.clientHeight / SIZE / RAD;
        at.slow = false; at.toLat = Math.max(-86, Math.min(86, at.toLat + dy * k / Math.sin(tilt(at.toDist)))); at.toLon -= dx * k / Math.max(0.3, Math.cos(at.toLat * RAD));
      },
      zoom: function (k) { at.slow = false; at.toDist = Math.max(SIZE * 0.45, Math.min(rest() * 1.7, at.toDist * k)); },
      step: function (dt) {
        if (rig.time - rig.last > 120) { home(); return; }
        luna.out += ((here ? 1 : 0) - luna.out) * (still ? 1 : 1 - Math.exp(-1.6 * dt));
        axes();
        if (Object.keys(rig.pointers).length || still) guide.vx = guide.vy = 0;
        else if (guide.vx || guide.vy) { guide.push(guide.vx * dt, guide.vy * dt); var s = Math.exp(-3 * dt); guide.vx *= s; guide.vy *= s; if (Math.hypot(guide.vx, guide.vy) < 6) guide.vx = guide.vy = 0; }
        var q = still ? 1 : 1 - Math.exp(-(at.slow ? 2.2 : 22) * dt);
        at.lat += (at.toLat - at.lat) * q; at.lon += (at.toLon - at.lon) * q; at.dist += (at.toDist - at.dist) * (still ? 1 : 1 - Math.exp(-(at.slow ? 2.2 : 10) * dt));
        var p = tilt(at.dist), d = spot(at.lat, at.lon); out(d, U); E.crossVectors(Y, U).normalize(); N.crossVectors(U, E);
        rig.target.copy(mid).addScaledVector(U, SIZE); rig.pos.copy(rig.target).addScaledVector(U, Math.sin(p) * at.dist).addScaledVector(N, -Math.cos(p) * at.dist);
        rig.up.copy(N).multiplyScalar(Math.sin(p)).addScaledVector(U, Math.cos(p));
      },
      moving: function () { return luna.out < 0.99 || guide.vx || guide.vy || Math.abs(at.toLat - at.lat) + Math.abs(at.toLon - at.lon) + Math.abs(at.toDist - at.dist) > 0.05; },
      left: function () { here = false; guide.vx = guide.vy = 0; bar.remove(); makeRoom(0, 0); document.body.classList.remove('on-moon'); document.getElementById('bar').inert = false; ctx.wake(); }
    };

    /* ---- Words and buttons ---- */
    var style = document.createElement('style'), bar = document.createElement('section'), words = document.createElement('div'), row = document.createElement('div');
    style.textContent = CSS; document.head.appendChild(style); bar.className = 'card moon-bar'; bar.setAttribute('aria-label', 'Places on the Moon'); words.setAttribute('role', 'status'); row.className = 'row'; bar.appendChild(words); bar.appendChild(row);
    function line(tag, text, cls) { var e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; words.appendChild(e); }
    function fit() { if (here && beside()) makeRoom(150, 0); else if (here) makeRoom(0, Math.min(bar.offsetHeight + 14, window.innerHeight * 0.5) / 2); }
    window.addEventListener('resize', fit);
    function tell(s) {
      words.textContent = ''; bar.classList.toggle('idle', !s);
      if (s) { line('h2', s.name); line('p', s.when, 'when'); line('p', s.text); } else { line('h2', 'Visiting the Moon'); line('p', 'These places are real. Pick one, or turn the Moon and tap.'); }
      SITES.forEach(function (o) { o.pill.classList.toggle('on', o === s); o.pill.setAttribute('aria-pressed', o === s ? 'true' : 'false'); }); fit(); rig.touched(); ctx.wake();
    }
    function go(s) {
      var d = s.lon - at.lon; at.toLat = s.lat; at.toLon = at.lon + (((d + 180) % 360) + 360) % 360 - 180; at.toDist = Math.min(rest(), SIZE * (rig.cam.aspect < 0.8 ? 1.35 : 0.95)); at.slow = true; guide.vx = guide.vy = 0; tell(s);
    }
    SITES.forEach(function (s) { s.pill = document.createElement('button'); s.pill.type = 'button'; s.pill.className = 'pill small'; s.pill.textContent = s.name; s.pill.addEventListener('click', function () { go(s); }); row.appendChild(s.pill); });
    /* Where a site is on the screen, or null when it is round the back */
    function where(s) {
      if (seen.copy(rig.pos).sub(mid).dot(out(s.dir, U)) < SIZE * 1.02) return null;
      return ctx.project(U.multiplyScalar(SIZE * 1.04).add(mid), SIZE * 0.13);
    }
    return {
      open: function (focus) {
        if (here) return;
        here = true; document.getElementById('app').appendChild(bar); document.body.classList.add('on-moon'); document.getElementById('bar').inert = true; rig.travel(guide); tell(null);
        at.lat = at.toLat = 6; at.lon = at.toLon = 0; at.dist = at.toDist = rest(); at.slow = false; if (focus) SITES[0].pill.focus({ preventScroll: true });
      },
      isOpen: function () { return here; },
      /* After leaving, the Moon eases back to its usual place */
      frame: function (dt) {
        if (!here && luna.out > 0) { luna.out = still ? 0 : Math.max(0, luna.out - dt / 3.2); ctx.wake(); }
        if (luna.out > 0) { toys.aim(ctx.now()); axes(); }
        group.visible = luna.out > 0;
      },
      tap: function (x, y, finger) {
        var best = null, near = 1e9;
        SITES.forEach(function (s) { var p = where(s), d = p ? Math.hypot(p.x - x, p.y - y) : 1e9; if (d < Math.max(finger ? 26 : 18, p ? p.r : 0) && d < near) { near = d; best = s; } });
        if (best) go(best); return !!best;
      },
      where: where, sites: SITES
    };
  };
})();
