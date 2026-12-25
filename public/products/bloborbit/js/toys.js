/* Just for fun: pretend planes, balloons, UFOs, asteroids, little spaceships, one flying cottage and two astronauts. None of it is real data,
   except that the Moon they stand on is in its true direction (and much too close).
   Everything lives in the globe's own turning frame. `s` is a size that grows with distance, so far things can still be seen. */
window.BO = window.BO || {};
(function () {
  var R = BO.R, PI = Math.PI, V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  /* India first, so its cities always have planes from the start. Bengaluru is kept clear on purpose. */
  var CITIES = [['Mumbai', 19.1, 72.9], ['Delhi', 28.6, 77.2], ['Kolkata', 22.6, 88.4], ['London', 51.5, -0.1], ['New York', 40.7, -74], ['São Paulo', -23.5, -46.6], ['Tokyo', 35.7, 139.7],
    ['Nairobi', -1.3, 36.8], ['Sydney', -33.9, 151.2], ['Los Angeles', 34, -118.3], ['Lagos', 6.5, 3.4], ['Singapore', 1.35, 103.8], ['Buenos Aires', -34.6, -58.4], ['Dubai', 25.2, 55.3],
    ['Honolulu', 21.3, -157.9], ['Cape Town', -33.9, 18.4], ['Mexico City', 19.4, -99.1], ['Istanbul', 41, 29], ['Jakarta', -6.2, 106.8], ['Auckland', -36.8, 174.8], ['Lima', -12, -77], ['Reykjavik', 64.1, -21.9],
    ['Seoul', 37.6, 127], ['Cairo', 30, 31.2], ['Toronto', 43.7, -79.4], ['Paris', 48.9, 2.4]];
  var FIELDS = [[38.6, 34.8], [26.9, 73.8], [-2.5, 34.8], [35.1, -106.6], [47.3, 1], [-24, 133], [-8, -52], [47, 104], [51, -106], [-22, 17], [-36, -65], [55, 40]];
  var FARMS = [[42, -93], [-34, -62], [48.5, 32], [30, 76], [-32, 147], [9, 8], [52, -115]];
  var TINTS = ['#e8746a', '#ffb36b', '#7cc4c0', '#b79be8', '#f29ab5', '#8fbf6a'].map(function (h) { return new THREE.Color(h); });
  var HOME = BO.onGlobe(12.97, 77.59, 1, V());
  CITIES.forEach(function (c) { c.dir = BO.onGlobe(c[1], c[2], 1, V()); });

  /* ---- Shapes: facing +Z, up is +Y ---- */
  function put(g, color, x, y, z, glow) { g.translate(x || 0, y || 0, z || 0); return { geo: g, color: typeof color === 'string' ? BO.rgb(color) : color, glow: glow || 0 }; }
  function box(w, h, d, color, x, y, z, turn, glow) { var g = new THREE.BoxGeometry(w, h, d); if (turn) g.rotateY(turn); return put(g, color, x, y, z, glow); }
  function ball(r, color, x, y, z, sy, sz, glow) { var g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, sy || 1, sz || 1); return put(g, color, x, y, z, glow); }
  function drum(a, b, h, color, x, y, z, glow, n, lie) { var g = new THREE.CylinderGeometry(a, b, h, n || 10); if (lie) g.rotateX(PI / 2); return put(g, color, x, y, z, glow); }

  function plane() {
    return [ball(0.17, '#fff6ea', 0, 0, 0, 1.1, 4.4), ball(0.12, '#ffb36b', 0, 0, 0.66), box(0.8, 0.05, 0.27, '#ffd9ae', -0.42, 0, 0.02, -0.42), box(0.8, 0.05, 0.27, '#ffd9ae', 0.42, 0, 0.02, 0.42),
      box(0.42, 0.05, 0.15, '#f2e4da', 0, 0.03, -0.62), box(0.05, 0.34, 0.24, '#e8746a', 0, 0.22, -0.6), box(0.3, 0.07, 0.1, '#ffe2ae', 0, 0.11, 0.42, 0, 1)];
  }
  function balloon() {
    var p = [], rings = [[0.16, -0.62], [0.6, 0.02], [0.74, 0.42], [0.56, 0.86], [0.12, 1.08]];
    for (var i = 0; i < 8; i++) for (var k = 0; k < 4; k++) {
      var a = rings[k], b = rings[k + 1], g = new THREE.CylinderGeometry(b[0], a[0], b[1] - a[1], 1, 1, true, i * PI / 4, PI / 4);
      p.push(put(g, i % 2 ? [1, 1, 1] : [1.3, 1.9, 1.8], 0, (a[1] + b[1]) / 2, 0, [0.6, 0.3, 0.1, 0][k]));   // the burner glows from below
    }
    p.push(ball(0.12, '#ffd98a', 0, -0.68, 0, 1.5, 1, 0.9), box(0.3, 0.24, 0.3, '#a8704a', 0, -0.98, 0), box(0.34, 0.05, 0.34, '#6b4530', 0, -0.85, 0));
    [-1, 1].forEach(function (x) { [-1, 1].forEach(function (z) { p.push(box(0.03, 0.3, 0.03, '#6b4530', x * 0.12, -0.7, z * 0.12)); }); });
    return p;
  }
  function ufo() {
    var p = [drum(0.5, 0.95, 0.24, '#c4b1ee', 0, 0.08, 0), drum(0.95, 0.45, 0.2, '#9c86cf', 0, -0.14, 0), ball(0.44, '#bff0e6', 0, 0.24, 0, 0.95, 1, 0.5), drum(0.3, 0.2, 0.08, '#ffe9a8', 0, -0.27, 0, 0.9),
      ball(0.17, '#8fd18a', 0, 0.62, 0), ball(0.05, '#2b2440', -0.07, 0.65, 0.14), ball(0.05, '#2b2440', 0.07, 0.65, 0.14)];
    for (var i = 0; i < 8; i++) p.push(ball(0.12, i % 2 ? '#ffb36b' : '#fff1c4', Math.cos(i * PI / 4) * 0.86, 0, Math.sin(i * PI / 4) * 0.86, 1, 1, 0.9));
    return p;
  }
  /* A flat patch on a ball of about size 1 */
  function crater(p, c, out, color) {
    var d = new THREE.CylinderGeometry(c[3] * 0.8, c[3] * 1.15, 0.12, 7);
    d.translate(0, out, 0); d.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(c[0], c[1], c[2]).normalize()))); p.push(put(d, color));
  }
  function rock() {
    var g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position.array, i, p;
    for (i = 0; i < a.length; i += 3) {
      var k = 0.82 + BO.hash(Math.round(a[i] * 40), Math.round(a[i + 1] * 40) + Math.round(a[i + 2] * 40) * 3) * 0.36;
      a[i] *= k * 1.15; a[i + 1] *= k * 0.9; a[i + 2] *= k;
    }
    p = [put(g, '#a893b0')];
    [[0.4, 0.7, 0.45, 0.34], [-0.7, 0.1, 0.65, 0.26], [0.75, -0.2, 0.3, 0.2], [0.6, -0.5, -0.6, 0.36], [-0.3, 0.5, -0.8, 0.24]].forEach(function (c) { crater(p, c, 0.9, '#7d6a8c'); });
    return p;
  }
  /* A chubby sky whale of a ship with a hoop for a wing */
  function whale() {
    var p = [ball(0.42, '#fff0dc', 0, 0, 0, 0.9, 2.2), ball(0.3, '#6fc0bd', 0, 0.16, 0.42, 0.9, 1.3, 0.3), drum(0.2, 0.26, 0.24, '#e8746a', 0, 0, -0.92, 0, 8, true), drum(0.17, 0.17, 0.06, '#ffe2ae', 0, 0, -1.06, 1, 8, true), box(0.07, 0.34, 0.36, '#e8746a', 0, 0.44, -0.5)];
    for (var i = 0; i < 12; i++) {
      var g = new THREE.BoxGeometry(0.46, 0.08, 0.3); g.translate(0, 0.86, -0.25); g.rotateZ(i * PI / 6); p.push(put(g, i % 3 ? '#f3b49f' : '#ffd9ae'));
    }
    [-1, 1].forEach(function (s) { p.push(box(0.5, 0.06, 0.16, '#d9cbe4', s * 0.6, 0, -0.25), ball(0.05, '#2b2440', s * 0.33, 0.02, 0.62)); });
    return p;
  }
  /* A flower bud ship: round nose, three petals at the back */
  function bud() {
    var p = [ball(0.32, '#b79be8', 0, 0, 0.2, 1, 1.7), ball(0.2, '#ffe2ae', 0, 0.14, 0.46, 1, 1.2, 0.8), drum(0.12, 0.2, 0.4, '#8b74bd', 0, 0, -0.45, 0, 7, true), ball(0.12, '#ffb36b', 0, 0, -0.68, 1, 1, 1)];
    for (var i = 0; i < 3; i++) { var g = new THREE.IcosahedronGeometry(0.34, 0); g.scale(0.75, 0.16, 1.5); g.rotateX(0.45); g.translate(0, 0.42, -0.5); g.rotateZ(i * PI * 2 / 3); p.push(put(g, '#f29ab5')); }
    return p;
  }
  function cow() {
    var p = [box(0.5, 0.42, 0.9, '#fff6ea', 0, 0.45, 0), box(0.52, 0.24, 0.3, '#5b4658', 0, 0.5, 0.1), box(0.3, 0.44, 0.26, '#5b4658', 0.12, 0.46, -0.34), box(0.32, 0.32, 0.34, '#fff6ea', 0, 0.68, 0.58), box(0.34, 0.16, 0.1, '#f2a9a4', 0, 0.6, 0.77)];
    [-1, 1].forEach(function (s) { p.push(box(0.14, 0.07, 0.07, '#5b4658', s * 0.22, 0.82, 0.52), box(0.05, 0.05, 0.03, '#2b2440', s * 0.09, 0.75, 0.76)); [-1, 1].forEach(function (z) { p.push(box(0.12, 0.28, 0.12, '#5b4658', s * 0.17, 0.12, z * 0.32)); }); });
    return p;
  }
  /* A round cottage on a wooden deck, held up by a dome of balloons. The balloons are drawn on their own, so some can float off */
  function house() {
    var p = [drum(0.76, 0.6, 0.15, '#8a5f45', 0, -1.5, 0), drum(0.5, 0.55, 0.62, '#f8e6c8', 0, -1.12, 0, 0, 8), drum(0.05, 0.86, 0.62, '#eeb04e', 0, -0.52, 0, 0, 8), drum(0.8, 0.88, 0.09, '#cf8138', 0, -0.83, 0, 0, 8),
      box(0.24, 0.42, 0.06, '#4fa39c', -0.19, -1.21, 0.5), ball(0.05, '#ffe2ae', -0.19, -1.1, 0.53, 1, 0.6, 1), box(0.34, 0.34, 0.05, '#8a5f45', 0.2, -1.1, 0.49), box(0.26, 0.26, 0.06, '#ffe2ae', 0.2, -1.1, 0.5, 0, 1), box(0.36, 0.09, 0.1, '#f29ab5', 0.2, -1.31, 0.54),
      box(0.06, 0.26, 0.26, '#ffe2ae', 0.52, -1.08, -0.05, 0, 1), box(0.06, 0.26, 0.26, '#ffe2ae', -0.52, -1.08, -0.05, 0, 1), box(0.26, 0.26, 0.06, '#ffe2ae', 0, -1.08, -0.52, 0, 1), ball(0.08, '#ffd98a', -0.6, -1.32, 0.34, 1.2, 1, 1)];
    [0.35, 0.55].forEach(function (x) { p.push(box(0.02, 0.64, 0.02, '#e9d3b4', x, -1.86, 0.45)); });
    for (var i = 0; i < 5; i++) { p.push(box(0.2, 0.03, 0.03, '#d9b48a', 0.45, -1.66 - i * 0.12, 0.45)); var g = new THREE.BoxGeometry(0.018, 0.95, 0.018); g.translate(0, 0.42, 0); g.rotateZ(0.42); g.rotateY(i * PI * 0.4); p.push(put(g, '#e9d3b4', 0, -0.26, 0)); }
    return p;
  }
  function moon() {
    var p = [put(new THREE.IcosahedronGeometry(1, 2), '#f3e8d8')], i, a, y;
    for (i = 0; i < 15; i++) {
      y = 1 - (i + 0.5) / 7.5; a = i * 2.4; var c = [Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y), 0.09 + BO.hash(i, 3) * 0.17]; crater(p, c, 0.93, '#d5c5cb');
    }
    return p;
  }
  /* A chunky little astronaut. One of the two holds a water pistol */
  function astro(wet) {
    var W1 = '#fff9ef', W2 = '#dcd3e6', p = [ball(0.42, W1, 0, 0.56, 0), ball(0.33, '#8a5a1e', 0, 0.57, 0.16, 0.86, 1), ball(0.07, '#ffe2ae', 0.12, 0.7, 0.43, 1, 0.5, 0.6), ball(0.38, W1, 0, -0.08, 0, 1.12, 0.9), box(0.5, 0.62, 0.26, W2, 0, 0.02, -0.42), box(0.34, 0.1, 0.06, '#7cc4c0', 0, -0.02, 0.34), ball(0.05, '#e8746a', 0.16, 0.38, -0.44, 1, 1, 1)];
    [-1, 1].forEach(function (x) {
      p.push(drum(0.17, 0.19, 0.42, W1, x * 0.19, -0.58, 0, 0, 7), box(0.3, 0.16, 0.42, '#b9a9cf', x * 0.2, -0.86, 0.05));
      if (x < 0 && wet) p.push(drum(0.12, 0.14, 0.62, W1, -0.36, 0.14, 0.42, 0, 7, true), ball(0.14, '#ffb36b', -0.36, 0.14, 0.78),
        box(0.13, 0.17, 0.52, '#ff9a3d', -0.36, 0.3, 0.98), ball(0.17, '#46c9c0', -0.36, 0.49, 0.9, 0.9, 1.25, 0.2), drum(0.05, 0.09, 0.14, '#46c9c0', -0.36, 0.31, 1.3, 0, 7, true));
      else p.push(ball(0.15, W1, x * 0.42, -0.08, 0.03, 2), ball(0.12, '#ffb36b', x * 0.46, -0.38, 0.06));
    });
    return p;
  }
  function puff() { return [ball(0.27, [1, 1, 1], 0, 0, 0, 1.16, 1, 0.14), drum(0.02, 0.06, 0.07, [0.8, 0.8, 0.8], 0, -0.33, 0, 0, 5)]; }
  function dog() {
    var p = [ball(0.12, '#c98a55', 0, 0, 0), ball(0.07, '#f8e6c8', 0, -0.03, 0.1), ball(0.028, '#2b2440', 0, -0.005, 0.17)];
    [-1, 1].forEach(function (x) { p.push(ball(0.06, '#8a5a3a', x * 0.115, 0.02, 0, 1.6), ball(0.02, '#2b2440', x * 0.05, 0.04, 0.105)); });
    return p;
  }
  function heart() {
    var tip = new THREE.ConeGeometry(0.52, 0.8, 8); tip.rotateX(PI); tip.scale(1, 1, 0.5);
    return [ball(0.3, [1, 1, 1], -0.23, 0.2, 0, 1, 0.55), ball(0.3, [1, 1, 1], 0.23, 0.2, 0, 1, 0.55), put(tip, [1, 1, 1], 0, -0.34, 0)];
  }
  function star() { var a = new THREE.IcosahedronGeometry(0.5, 0), b = new THREE.IcosahedronGeometry(0.5, 0); a.scale(0.3, 1.3, 0.3); b.scale(1.3, 0.3, 0.3); return [put(a, [1, 1, 1]), put(b, [1, 1, 1])]; }

  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  /* Direction from the Earth to the Moon (Astronomical Almanac's short formula, good to about a third of a degree) */
  function moonDirection(ms, out) {
    var c = (ms / BO.DAY - 10957.5) / 36525, S = function (a, b) { return Math.sin((a + b * c) % 360 * BO.RAD); };
    var lon = (218.32 + 481267.881 * c) % 360 + 6.29 * S(135, 477198.87) - 1.27 * S(259.3, -413335.36) + 0.66 * S(235.7, 890534.22) + 0.21 * S(269.9, 954397.74) - 0.19 * S(357.5, 35999.05) - 0.11 * S(186.5, 966404.03);
    var lat = (5.13 * S(93.3, 483202.02) + 0.28 * S(228.2, 960400.89) - 0.28 * S(318.3, 6003.15) - 0.17 * S(217.6, -407332.21)) * BO.RAD, tilt = (23.4393 - 0.013 * c) * BO.RAD;
    var x = Math.cos(lat) * Math.cos(lon * BO.RAD), y = Math.cos(lat) * Math.sin(lon * BO.RAD), z = Math.sin(lat);
    return BO.toScene(x, Math.cos(tilt) * y - Math.sin(tilt) * z, Math.sin(tilt) * y + Math.cos(tilt) * z, out);
  }

  BO.toys = function (ctx) {
    var group = new THREE.Group(), still = ctx.still, time = 0, checkAt = 0, toys = [], bits = [], owner = null, K = {}, chosen = null, chosenFor = 0;
    /* At night these keep their own colours, as if softly lit from where you are looking */
    var night = { value: V() }, ground = BO.cozyMaterial({ lamp: night }), cloth = BO.cozyMaterial({ lamp: night }), space = BO.cozyMaterial({ model: true }), plain = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    /* On the Moon the sunny side depends only on where the sun is, not on day and night down here */
    function lunar(m) { m.fragmentShader = m.fragmentShader.replace('day = lit, dusk = lit', 'day = smoothstep(-0.2, 0.3, dot(n, sunDir)), dusk = 0.0'); return m; }
    var dusty = lunar(BO.cozyMaterial({ model: true })), suit = lunar(BO.cozyMaterial({ model: true, lamp: night })); suit.defines.LAMP = '';
    var beamMat = new THREE.MeshBasicMaterial({ color: '#fff0b0', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    var tag = document.createElement('div'), eye = V(), face = new THREE.Quaternion(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), X = V(), Y = V(), Z = V(), W = V(), P = V(), S = V(), L = V(), over = V(0, 1, 0);
    tag.className = 'card toy-tag'; tag.hidden = true; tag.setAttribute('role', 'status');

    /* One draw call for each kind */
    function kind(name, shape, mat, room, tint) {
      var m = new THREE.InstancedMesh(BO.mergeGeos(shape()), mat, room); m.frustumCulled = false; m.tint = tint; group.add(m); K[name] = m;
      if (tint) for (var i = 0; i < room; i++) m.setColorAt(i, TINTS[0]);
      m.count = 0;
    }
    kind('plane', plane, ground, 14); kind('balloon', balloon, cloth, 40, true); kind('ufo', ufo, ground, 4); kind('rock', rock, space, 3);
    kind('whale', whale, space, 2); kind('bud', bud, space, 2); kind('cow', cow, space, 1); kind('heart', heart, plain, 40, true); kind('star', star, plain, 90, true);
    kind('house', house, ground, 1); kind('puff', puff, cloth, 24, true); kind('dog', dog, ground, 1);
    kind('moon', moon, dusty, 1); kind('astro', astro, suit, 1); kind('wet', function () { return astro(true); }, suit, 1); kind('drop', function () { return [ball(0.5, [1, 1, 1], 0, 0, 0, 1.5)]; }, plain, 40, true);
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.75, 1, 12, 1, true), beamMat); beam.visible = false; beam.renderOrder = 5; group.add(beam);

    /* ---- Who is out there ---- */
    function add(kindName, more) { var t = { kind: kindName, pos: V(), f: V(0, 0, 1), up: V(0, 1, 0), s: 1, big: 1, show: 0, act: -1, seed: Math.random() * 9 }; for (var k in more) t[k] = more[k]; toys.push(t); return t; }
    function tooNear(a, b) { for (var i = 0; i <= 12; i++) if (P.copy(a).lerp(b, i / 12).normalize().angleTo(HOME) < 0.1) return true; return false; }
    function route(t, from) {
      var to, ang, n = 0;
      do { to = CITIES[Math.floor(Math.random() * CITIES.length)]; ang = from.dir.angleTo(to.dir); } while ((ang < 0.35 || ang > 1.7 || tooNear(from.dir, to.dir)) && n++ < 80);
      t.from = from; t.to = to; t.ang = ang; t.go = 0; t.side = V().copy(to.dir).addScaledVector(from.dir, -to.dir.dot(from.dir)).normalize();
    }
    CITIES.slice(0, 12).forEach(function (c, i) { route(add('plane', { big: 1 }), c); toys[i].go = rand(0.08, 0.75); });
    FIELDS.forEach(function (f, i) { add('balloon', { spot: f, tint: TINTS[i % 6], big: rand(0.85, 1.1) }); });
    FARMS.slice(0, 4).forEach(function (f) { add('ufo', { spot: f, foot: V(), big: 1.15 }); });
    [1, 0.55, 0.38].forEach(function (b, i) { add('rock', { big: b * 1.2, n: i, go: 9 }); });
    [['whale', 118, 0], ['bud', 128, 2.4]].forEach(function (d) {
      var a = V(rand(-1, 1), rand(-0.4, 0.4), rand(-1, 1)).normalize(), b = V(rand(-1, 1), rand(0.4, 1), rand(-1, 1)).cross(a).normalize(), lead = add(d[0], { a: a, b: b, high: d[1], go: d[2], big: 1.5 });
      lead.pal = add(d[0], { a: a, b: b, high: d[1] + 2, go: d[2] - 0.07, big: 0.8 }); lead.pal.pal = lead;
    });
    /* One house, on a slow lap that never comes near Bengaluru but starts on that side of the world */
    var axis = V(); do { axis.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); } while (Math.abs(Math.abs(axis.dot(HOME)) - 0.5) > 0.15);
    var near = V().copy(HOME).addScaledVector(axis, -axis.dot(HOME)).normalize();
    add('house', { a: near, b: V().crossVectors(axis, near), go: rand(-0.5, 0.3), wide: 1.6, big: 1.35, off: 0 });
    var luna = add('moon', { big: 3.4, cap: 7, out: 0 }), duo = add('duo', { big: 1.7, turn: 1, side: 1, front: { pos: V(), up: V(), f: V() }, back: { pos: V(), up: V(), f: V() } }), WATER = new THREE.Color('#8fdcf5');
    var DOME = [];
    for (var n = 0; n < 17; n++) { var far = 0.86 * Math.sqrt(n / 16), way = n * 2.4; DOME.push(V(Math.cos(way) * far, 1.12 - far * far * 0.62 + (n % 3) * 0.05, Math.sin(way) * far)); }
    var rocks = toys.filter(function (t) { return t.kind === 'rock'; }), pass = { wait: 6, u: 1, p: V(0, 145, 0), d: V(1, 0, 0) };

    /* ---- Sparkles, hearts and tiny balloons ---- */
    function bit(name, from, v, life, size, color, long, up) { if (bits.length < 120) bits.push({ of: owner, k: name, p: from.clone(), v: v, age: 0, life: life, s: size, c: color, long: long, up: up }); }
    function burst(from, up, n, size) {
      for (var i = 0; i < n; i++) bit('star', from, V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().addScaledVector(up, 0.3).multiplyScalar(rand(1, 3) * size), rand(1.4, 2.8), size * rand(0.25, 0.55), TINTS[i % 6]);
    }
    /* Soft notes through the music's own volume, and only when the sound is on */
    function chime(notes) {
      var m = BO.music, c = m.ctx; if (!c || m.muted || c.state !== 'running') return;
      notes.forEach(function (n, i) {
        var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.03 + i * 0.12;
        o.type = 'sine'; o.frequency.value = 440 * Math.pow(2, (n - 69) / 12);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        o.connect(g); g.connect(m.out); o.start(t); o.stop(t + 1.2);
      });
    }

    /* ---- Moving ---- */
    /* Seen from straight above, everything would look like a dot. From far away, lean things over so they show their side,
       with their feet towards the bottom of the screen.
       most: how directly they may point at the camera, from 0 to 1 */
    function lean(t, most, out) {
      out.copy(t.up); if (t.s < 0.8 && !t.wide) return out;
      var to = W.copy(eye).sub(t.pos).normalize(), c = out.dot(to); if (c <= most) return out;
      out.addScaledVector(to, -c).addScaledVector(over, (t.wide ? 6 : 1.4) * smooth((c - most) * 3)).addScaledVector(to, -out.dot(to)).normalize().multiplyScalar(Math.sqrt(1 - most * most)).addScaledVector(to, most);
      return t.wide ? out : out.lerp(t.up, 1 - smooth((t.s - 0.8) / 0.8)).normalize();
    }
    function drift(t, wide, slow) {
      var a = t.seed + (still ? 0 : time * slow), lat = t.spot[0] + Math.sin(a) * wide, lon = t.spot[1] + Math.cos(a) * wide / Math.cos(t.spot[0] * BO.RAD);
      BO.onGlobe(lat, lon, 1, t.up); t.land = R + BO.landHeight(lat, lon);
      t.f.set(-t.up.z, 0, t.up.x).normalize();
    }
    var A = V(), B = V(), Q = V(), MOON_AT = 164, POLE = V(0, 1, 0), clock = 0;
    var MOVE = {
      plane: function (t, dt) {
        if (!still) t.go += dt * 0.0085 / t.ang;
        if (t.go >= 1) route(t, t.to);
        var a = t.go * t.ang; t.up.copy(t.from.dir).multiplyScalar(Math.cos(a)).addScaledVector(t.side, Math.sin(a));
        t.f.copy(t.side).multiplyScalar(Math.cos(a)).addScaledVector(t.from.dir, -Math.sin(a));
        t.pos.copy(t.up).multiplyScalar(R + 1.8 + 3.6 * Math.sin(PI * t.go));
        t.grow = smooth(t.go * 14) * smooth((1 - t.go) * 14);
        if (t.act >= 0 && !still) {
          /* One round loop, leaving hearts behind */
          var q = smooth(t.act / 2.6) * PI * 2, r = 1.7 * t.s, U = lean(t, 0.35, L);
          t.pos.addScaledVector(t.f, r * Math.sin(q)).addScaledVector(U, r * (1 - Math.cos(q)));
          t.up.lerp(U, smooth(t.act * 3) * smooth((2.7 - t.act) * 3)).normalize();
          W.copy(t.f); t.f.multiplyScalar(Math.cos(q)).addScaledVector(U, Math.sin(q)); t.up.multiplyScalar(Math.cos(q)).addScaledVector(W, -Math.sin(q));
          if (t.act < 2.6 && t.act > t.next) { t.next += 0.17; bit('heart', t.pos, V(), 2.4, t.s * 0.6, TINTS[t.next * 10 % 2 < 1 ? 4 : 0]); }
          if (t.act > 2.7) t.act = -1;
        }
      },
      balloon: function (t) {
        drift(t, 2.4, 0.02);
        t.pos.copy(t.up).multiplyScalar(t.land); lean(t, 0.45, L); t.pos.addScaledVector(L, 0.5 + 1.1 * t.s + (still ? 0 : Math.sin(time * 0.5 + t.seed) * 0.12 * t.s)); t.up.copy(L); t.puff = 1;
        if (t.act >= 0) {
          if (!still) t.puff = 1 + 0.4 * Math.exp(-t.act * 1.6) * Math.sin(Math.min(t.act, 3) * 6);
          if (t.act > t.next && t.next < 1.4) { t.next += 0.2; W.copy(t.pos).addScaledVector(t.up, 0.9 * t.s); bit('balloon', W, V(1, 0, 0).applyQuaternion(face).multiplyScalar((Math.round(t.next * 5) % 2 ? 1 : -1) * rand(0.5, 1.1) * t.s).addScaledVector(t.up, rand(0.2, 0.7) * t.s), 4, t.s * 0.3, TINTS[Math.floor(rand(0, 6))], null, t.up.clone()); }
          if (t.act > 4) t.act = -1;
        }
      },
      ufo: function (t) {
        drift(t, 4, t.act >= 0 ? 0 : 0.035);
        if (t.act >= 0) { BO.onGlobe(t.hold[0], t.hold[1], 1, t.up); }
        var a = t.act, h = 1.2 + 1.9 * t.s, tilt = still ? 0 : Math.sin(time * 1.1 + t.seed) * 0.12 + (a > 2 && a < 3 ? Math.sin(a * 16) * 0.16 : 0);
        t.pos.copy(t.up).multiplyScalar(t.land); t.foot.copy(t.pos); P.copy(lean(t, 0.4, L));
        t.pos.addScaledVector(P, h + (still ? 0 : Math.sin(time * 0.8 + t.seed) * 0.1 * t.s)); t.up.copy(P).addScaledVector(W.crossVectors(P, t.f), tilt).normalize();
        if (a >= 0) {
          var on = still ? smooth(a * 3) * smooth((3 - a) * 3) : smooth(a * 2) * smooth((5.2 - a) * 2), rise = still ? 0.45 : smooth((a - 0.5) / 1.5) * smooth((4.4 - a) / 1.4);
          beam.visible = on > 0.02; beam.position.copy(t.foot).addScaledVector(P, h / 2); beam.quaternion.setFromUnitVectors(Y.set(0, 1, 0), P); beam.scale.set(t.s * on, h, t.s * on); beamMat.opacity = 0.5 * on;
          herd.pos.copy(t.foot).addScaledVector(P, rise * (h - 0.6 * t.s)); herd.up.copy(P); herd.f.copy(t.f);
          if (!still) { X.crossVectors(P, t.f); herd.f.multiplyScalar(Math.cos(a * 2.4)).addScaledVector(X, Math.sin(a * 2.4)); }
          herd.s = t.s * 0.9 * on * (rise > 0.97 ? 0 : 1); herd.on = t;
          if (a > 2 && t.next < 1) { t.next = 9; burst(t.pos, P, 8, t.s * 0.5); }
          if (a > (still ? 3 : 5.2)) { t.act = -1; herd.on = null; beam.visible = false; }
        }
      },
      rock: function (t) {
        t.pos.copy(pass.p).addScaledVector(pass.d, pass.u * 105 - t.n * 7).addScaledVector(W.crossVectors(pass.p, pass.d).normalize(), t.n % 2 ? 6 : t.n ? -5 : 0);
        t.grow = pass.wait > 0 || t.gone ? 0 : smooth((1 - Math.abs(pass.u)) * 6);
        var a = still ? t.seed : time * (0.25 + t.n * 0.1) + t.seed; t.up.set(Math.sin(a), Math.cos(a), 0.4).normalize(); t.f.crossVectors(t.up, W.set(0.3, 0.1, 1)).normalize();
        if (t.act >= 0) { if (still) t.puff = 1; else { t.puff = 1 + t.act * 1.5; if (t.act > 0.22) { t.gone = true; t.act = -1; t.puff = 1; burst(t.pos, W.copy(t.pos).normalize(), 26, t.s * Math.max(0.9, t.big) * 1.7); } } if (t.act > 3) t.act = -1; }
      },
      house: function (t, dt) {
        if (!still) t.go += dt * 0.006;
        t.up.copy(t.a).multiplyScalar(Math.cos(t.go)).addScaledVector(t.b, Math.sin(t.go)); t.pos.copy(t.up).multiplyScalar(R + 4.6); lean(t, 0.24, L); P.copy(t.up); t.up.copy(L);
        /* Mostly turned towards you, so the door and the lit window can be seen */
        t.f.copy(eye).sub(t.pos).normalize().addScaledVector(X.crossVectors(t.up, t.f.copy(eye).normalize()), 0.45); t.f.addScaledVector(t.up, -t.f.dot(t.up)).normalize();
        var a = t.act, bob = still ? 0 : Math.sin(time * 0.6 + t.seed) * 0.1 + (a >= 0 ? Math.sin(a * 5) * 0.22 * smooth(a * 2) * smooth((3.4 - a) * 0.8) : 0);
        t.pos.addScaledVector(P, 1.7 * t.s).addScaledVector(t.up, bob * t.s);   // straight up from the ground, however it leans
        if (a >= 0) {
          while (!still && t.off < 5 && a > t.next) { t.next += 0.22; inside(t, DOME[16 - t.off], t.s * t.big, W); bit('puff', W, V(1, 0, 0).applyQuaternion(face).multiplyScalar(rand(-0.6, 0.6) * t.s).addScaledVector(t.up, rand(0.5, 0.8) * t.s), 3.6, t.s * t.big, TINTS[(16 - t.off) % 6], null, t.up.clone()); t.off++; }
          if (a > 4.6) { t.act = -1; t.off = 0; t.back = 0; }
        }
        if (t.back < 1) t.back += dt * 0.8;
      },
      moon: function (t) {
        ctx.globe.worldToLocal(moonDirection(clock, t.up)).normalize(); t.pos.copy(t.up).multiplyScalar(MOON_AT + 236 * t.out);
        t.f.copy(t.up).negate(); t.up.set(0, 0.917, 0.398).applyAxisAngle(POLE, -ctx.globe.rotation.y); t.up.addScaledVector(t.f, -t.f.dot(t.up)).normalize();
        t.s = t.base + (20 / t.big - t.base) * t.out; if (still) { if (t.act > 3) t.act = -1; return; }
        if (duo.act >= 0) t.s *= 1 + 0.3 * (1 - t.out) * smooth(duo.act * 2.5) * smooth((5.6 - duo.act) * 2.5);
        if (t.act >= 0) { t.s *= 1 + 0.07 * Math.exp(-t.act * 1.5) * Math.sin(t.act * 9); if (t.act > 3) t.act = -1; }
      },
      /* "Wait, it's all blobs?" Both stand on top of the Moon as you see it, side on, looking towards the Earth */
      duo: function (t, dt) {
        var a = t.act, r = luna.s * luna.big, k, gone = luna.out, near = 1 - 0.5 * gone, s = r * (0.33 - 0.19 * gone);
        t.s = luna.s; Q.copy(eye).sub(luna.pos).normalize(); A.crossVectors(over, Q).normalize(); B.crossVectors(Q, A);
        k = -luna.pos.dot(A); if (!gone && Math.abs(k) > 14) t.side = k < 0 ? -1 : 1;
        t.turn += (t.side - t.turn) * (still ? 1 : 1 - Math.exp(-3 * dt)); k = Math.max(-1, Math.min(1, t.turn));
        A.multiplyScalar(k).addScaledVector(Q, -Math.sqrt(1 - k * k));
        if (gone) { B.lerp(luna.up, gone).normalize(); Q.lerp(luna.f, gone).addScaledVector(B, -Q.dot(B)).normalize(); A.crossVectors(B, Q).multiplyScalar(t.side); }   // while someone visits, they stay by the north pole
        t.big = 1.7 * (1 - 0.55 * gone);
        var hop = a >= 0 && !still, shake = hop ? smooth((a - 2.7) * 4) * smooth((4.9 - a) * 0.8) : 0;
        [[t.front, 0.4 * near, 1, hop ? Math.max(0, Math.sin(a * 8)) * 0.14 * (a < 0.78 ? 1 : 0) : 0], [t.back, -0.5 * near, 1.28, hop && a > 1.5 && a < 1.9 ? Math.sin((a - 1.5) * 7.8) * 0.1 : 0]].forEach(function (d, i) {
          var o = d[0], bob = still ? 0 : Math.sin(time * 0.9 + i * 2) * 0.03, way = d[1] * 0.4 + bob + (i ? 0 : shake * (0.25 + Math.sin(a * 13) * 0.12));
          o.s = s * d[2];
          o.pos.copy(luna.pos).addScaledVector(W.copy(B).multiplyScalar(Math.cos(d[1])).addScaledVector(A, Math.sin(d[1])).addScaledVector(Q, 0.3 * near).normalize(), r * 0.97);
          o.up.copy(B).multiplyScalar(Math.cos(way)).addScaledVector(A, Math.sin(way)).addScaledVector(Q, 0.1).normalize();
          o.f.copy(A).addScaledVector(Q, 0.25 + (i ? 0 : shake * Math.sin(a * 24) * 0.7)); o.f.addScaledVector(o.up, -o.f.dot(o.up)).normalize();
          o.pos.addScaledVector(o.up, o.s * (0.92 + d[3]));
        });
        t.pos.copy(t.front.pos).lerp(t.back.pos, 0.5);
        if (a < 0) return;
        if (t.next < 1 && a > 1.5) { t.next = 2.4; if (chosen === t) { say('Always has been.'); chime([67, 60]); } }
        /* Squirt! And a splash where it lands */
        if (t.next > 1 && a > t.next && a < 3.3) {
          inside(t.back, L.set(-0.36, 0.31, 1.4), t.back.s, P); inside(t.front, L.set(0, 0.5, -0.4), s, S.set(0, 0, 0)); L.copy(S).sub(P);
          if (still) { t.next = 9; for (var i = 1; i < 5; i++) bit('drop', W.copy(P).addScaledVector(L, i / 5), V(), 1.8, s * 0.22, WATER, null, L.clone().normalize()); }
          else {
            t.next += 0.07; bit('drop', P, L.clone().multiplyScalar(2.6).addScaledVector(B, rand(-0.4, 0.4) * s), 0.4, s * 0.34, WATER, null, L.clone().normalize());
            if (a > 2.7) bit('drop', S, V().copy(L).multiplyScalar(rand(-0.8, 0.5)).addScaledVector(B, rand(0.6, 2) * s).addScaledVector(Q, rand(-0.5, 1) * s), 0.9, s * 0.17, WATER, null, B.clone());
          }
        }
        if (a > 5.6) t.act = -1;
      },
      whale: ship, bud: ship
    };
    function ship(t, dt) {
      if (!still) t.go += dt * 0.016;
      t.up.copy(t.a).multiplyScalar(Math.cos(t.go)).addScaledVector(t.b, Math.sin(t.go)); t.f.copy(t.b).multiplyScalar(Math.cos(t.go)).addScaledVector(t.a, -Math.sin(t.go));
      t.pos.copy(t.up).multiplyScalar(t.high + (still ? 0 : Math.sin(time * 0.6 + t.seed) * 0.8)); t.long = 1; t.grow = 1; lean(t, 0.55, L); t.up.copy(L);
      if (t.act >= 0 && !still) {
        /* Lean back, stretch into light, be gone, and pop up again */
        var a = t.act, back = smooth(a / 0.5) * (a < 0.5 ? 1 : 0), dash = Math.max(0, Math.min(1, (a - 0.5) / 0.35)), come = smooth((a - 2.4) / 0.9);
        if (a < 0.85) { t.pos.addScaledVector(t.f, (-0.8 * back + 14 * dash * dash) * t.s); t.long = 1 - back * 0.25 + dash * 7; t.grow = 1 - smooth((dash - 0.6) * 2.5); }
        else if (a < 2.4) t.grow = 0;
        else { t.pos.addScaledVector(t.f, -9 * (1 - come) * (1 - come) * t.s); t.long = 1 + 5 * (1 - come); t.grow = smooth(come * 3); }
        if (a > 0.55 && t.next < 1) {
          t.next = 1;
          for (var i = 0; i < 12; i++) { W.copy(t.pos).addScaledVector(t.up, rand(-1, 1) * t.s).addScaledVector(X.crossVectors(t.up, t.f), rand(-1, 1) * t.s); bit('star', W, V().copy(t.f).multiplyScalar(rand(4, 12) * t.s), rand(0.6, 1.3), t.s * 0.22, TINTS[i % 3 + 1], V().copy(t.f)); }
        }
        if (a > 2.5 && t.next < 2) { t.next = 2; burst(t.pos, t.up, 8, t.s * 0.6); }
        if (a > 3.4) t.act = -1;
      }
    }
    /* A spot given in a thing's own shape, out in the globe's frame */
    function inside(t, v, s, out) { X.crossVectors(t.up, t.f); return out.copy(t.pos).addScaledVector(X, v.x * s).addScaledVector(t.up, v.y * s).addScaledVector(t.f, v.z * s); }
    var WINDOW = V();
    function dress(t, s) {
      DOME.forEach(function (d, i) {
        if (i > 16 - t.off) return;
        var k = s * (i > 11 && t.back < 1 ? smooth(t.back) : 1); if (k > 0.02) stamp('puff', inside(t, d, s, W), t.f, t.up, k, k, k, TINTS[i % 6]);
      });
      /* Someone wants to see who knocked */
      if (t.act >= 0) { var out = smooth((t.act - 0.3) * 2.5) * smooth((4.4 - t.act) * 2.5), nod = still ? 0 : Math.sin(t.act * 7) * 0.025; if (out > 0.05) stamp('dog', inside(t, WINDOW.set(0.2, -1.2 + out * 0.12 + nod, 0.46 + out * 0.14), s, W), t.f, t.up, s * out * 1.25, s * out * 1.25, s * out * 1.25); }
    }
    var herd = { pos: V(), up: V(), f: V(), s: 0, on: null };

    /* A new pass, well clear of the Earth: beside it on a wide screen, above it on a tall one, so it never looks like it is falling */
    function newPass() {
      var wide = ctx.camera.aspect > 1; Z.copy(eye).normalize();
      if (wide) pass.p.set(Math.random() < 0.5 ? 1 : -1, rand(-0.4, 0.4), 0); else pass.p.set(rand(-0.3, 0.3), 1, 0);
      pass.p.applyQuaternion(face); pass.p.addScaledVector(Z, -pass.p.dot(Z)).normalize();
      pass.d.crossVectors(pass.p, Z).multiplyScalar(Math.random() < 0.5 ? 1 : -1); pass.p.multiplyScalar(rand(138, 150)); pass.u = still ? 0.1 : -1;
      rocks.forEach(function (r) { r.gone = false; });
    }

    /* ---- Drawing ---- */
    var count = {};
    function stamp(name, pos, f, up, sx, sy, sz, color) {
      var m = K[name], i = count[name] || 0; if (i >= m.instanceMatrix.count) return;
      Z.copy(f); X.crossVectors(up, Z).normalize(); Y.crossVectors(Z, X);
      m.setMatrixAt(i, M2.makeBasis(X, Y, Z).scale(S.set(sx, sy, sz)).setPosition(pos)); if (m.tint) m.setColorAt(i, color);
      count[name] = i + 1;
    }
    function onScreen(t) { return ctx.project(ctx.globe.localToWorld(P.copy(t.pos)), 0.95 * t.s * t.big * (t.wide || 1)); }
    /* Is all of this astronaut free of the Earth's edge? Both must be, or neither shows. Before the act there has to be room for the Moon to grow too */
    function clearOfEarth(o) {
      var far = eye.length(), acting = duo.act >= 0;
      W.copy(o.pos).sub(luna.pos).multiplyScalar(acting ? 1 : 1.3).add(luna.pos).sub(eye); var d = W.length();
      return d * d < far * far - R * R || W.angleTo(P.copy(eye).negate()) > Math.asin(Math.min(1, (R + 2) / far)) + o.s * (acting ? 0.5 : 1.7) / d;
    }
    /* Step aside rather than sit in front of the followed satellite, the camera or Bengaluru.
       In the middle of its act a thing stays by the satellite, and steps aside once its label has gone. */
    function mayShow(t) {
      if (t === duo) return luna.may && clearOfEarth(t.front) && clearOfEarth(t.back);
      var away = t.pos.distanceTo(eye); if (away < 9) return false;
      /* The Moon never passes in front of the Earth. Behind it is fine, and so is rising from behind it */
      if (t === luna) {
        if (t.out || duo.act >= 0 || chosenFor > 0 && (chosen === t || chosen === duo)) return true;
        var far = eye.length(); W.copy(t.pos).sub(eye);
        if (away < 45 || away < far && W.angleTo(P.copy(eye).negate()) < Math.asin(Math.min(1, R / far)) + 1.5 * t.s * t.big / away) return false;
        if (away > far) return true;
      }
      if (away < 75 && t.kind !== 'rock' && W.copy(t.pos).normalize().angleTo(HOME) < 0.075) return false;
      var p = onScreen(t); if (!p) return true;
      function clear(o) { return !o || Math.hypot(p.x - o.x, p.y - o.y) > o.r * 0.85 + p.r; }
      if (t.act < 0 && !(t === chosen && chosenFor > 0) && !clear(ctx.followed())) return false;
      return P.copy(HOME).multiplyScalar(R).distanceTo(eye) > 75 || clear(ctx.project(ctx.globe.localToWorld(P), 2.6));
    }
    function drawTag() {
      var p = chosen && chosenFor > 0 && chosen.show > 0.3 && !document.body.classList.contains('ambient') && ctx.project(ctx.globe.localToWorld(P.copy(chosen.tagAt || chosen.pos)), (chosen.kind === 'plane' ? 3.4 : chosen.kind === 'ufo' || chosen === duo ? 1.1 : chosen.wide || 1.5) * chosen.s * chosen.big);
      tag.hidden = !p; if (!p) return;
      var w = tag.offsetWidth / 2 + 10, x = Math.max(w, Math.min(window.innerWidth - w, p.x)), above = p.y - p.r > tag.offsetHeight + 80;
      tag.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (above ? p.y - p.r - 8 : Math.max(70, p.y + p.r + 8)).toFixed(1) + 'px) translate(-50%,' + (above ? '-100%' : '0') + ')';
    }

    /* How long each act is, and how much bigger it gets meanwhile */
    var ENDS = { plane: [2.7, 0.3], balloon: [4, 0.35], ufo: [5.2, 0.7], house: [4.6, 0.45], moon: [3, 0] };
    var SAY = {
      plane: function (t) { return [t.from[0] + ' to ' + t.to[0], 'A pretend flight']; }, balloon: function () { return ['Up, up and away!']; }, ufo: function () { return ['Moo?', 'The cow gets home safely']; },
      rock: function () { return ['Make a wish!']; }, whale: function () { return ['Whoosh!', 'Back in a blink']; }, bud: function () { return ['Whoosh!', 'Back in a blink']; },
      house: function () { return ['Woof! Nice view up here', 'A cottage on the breeze']; },
      moon: function () { return ['The Moon', 'Much closer than in real life']; }, duo: function () { return ['Wait, it\u2019s all blobs?']; }
    };
    var NOTES = { plane: [72, 76, 79], balloon: [67, 72, 74], ufo: [64, 71, 64], rock: [84, 81, 79, 76], whale: [60, 67, 76], bud: [64, 71, 79], house: [65, 69, 72, 77], moon: [60, 67, 72], duo: [72, 74, 79] };
    function say(s, small) { var e = document.createElement(small ? 'span' : 'b'); e.textContent = s; tag.appendChild(e); }
    function play(t) {
      if (t.kind === 'ufo') { if (herd.on) herd.on.act = -1; var n = t.foot.clone().normalize(), la = Math.asin(Math.max(-1, Math.min(1, n.y))) / BO.RAD; t.hold = [la, Math.atan2(-n.z, n.x) / BO.RAD]; }
      t.act = 0; t.next = 0; t.tagAt = t.kind === 'rock' || t.pal ? t.pos.clone() : null;
      if (t.pal && t.pal.act < 0) { t.pal.act = 0; t.pal.next = 0; }
      owner = t; if (still && t.kind !== 'ufo' && t !== duo) burst(t.pos, t.up, 6, t.s * 0.6);
      chosen = t; chosenFor = t === duo ? 5.6 : t === luna ? 7 : t.kind === 'ufo' ? 5 : 4;
      tag.hidden = false; tag.textContent = ''; tag.classList.toggle('talk', t === duo); tag.classList.toggle('flip', duo.side < 0); SAY[t.kind](t).forEach(say);
      if (t === luna) { var go = document.createElement('button'); go.type = 'button'; go.className = 'pill small'; go.textContent = 'Visit'; go.addEventListener('click', function () { chosenFor = 0; ctx.visitMoon(); }); tag.appendChild(go); }
      chime(NOTES[t.kind]); ctx.wake();
    }

    var api = {
      group: group, moon: { luna: luna, mesh: K.moon, paint: suit, group: group, aim: function (ms) { clock = ms; MOVE.moon(luna); } },
      start: function (status) { document.getElementById('scene').after(tag); status('All pretend, except where the Moon is. Tap one and see what happens.'); },
      stop: function () { tag.remove(); group.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); [ground, cloth, space, plain, beamMat, dusty, suit].forEach(function (m) { m.dispose(); }); },
      frame: function (dt, ms) {
        time += dt; clock = ms; count = {};
        night.value.copy(ctx.camera.position); ground.uniforms.reach.value = cloth.uniforms.reach.value = suit.uniforms.reach.value = ctx.camera.position.length();
        ctx.globe.worldToLocal(eye.copy(ctx.camera.position)); face.copy(ctx.globe.quaternion).conjugate().multiply(ctx.camera.quaternion); over.set(0, 1, 0).applyQuaternion(face);
        if (pass.wait > 0) { pass.wait -= dt; if (pass.wait <= 0) newPass(); }
        else if (!still) { pass.u += dt / 32; if (pass.u > 1 || rocks[0].gone && !bits.length) pass.wait = rand(14, 30); }
        var check = time > checkAt; if (check) checkAt = time + 0.2;
        var busy = bits.length > 0;
        toys.forEach(function (t) {
          if (t.act >= 0) { t.act += dt; busy = true; }
          /* Hold the size while it performs, so the act stays smooth */
          if (t.act < 0) t.base = t.s = Math.max(0.42, Math.min(t.cap || 3.4, t.pos.distanceTo(eye) / 72));
          else if (!still && ENDS[t.kind]) t.s = t.base * (1 + ENDS[t.kind][1] * smooth(t.act * 2.5) * smooth((ENDS[t.kind][0] - t.act) * 2.5));
          owner = t; MOVE[t.kind](t, dt);
          if (check) t.may = mayShow(t);
          t.show += ((t.may ? 1 : 0) - t.show) * (still ? 1 : 1 - Math.exp(-4 * dt));
          var s = t.s * t.big * t.show * (t.grow === undefined ? 1 : t.grow) * (t.puff || 1); t.seen = s > 0.12;
          if (t.seen && t === duo) [t.front, t.back].forEach(function (o, i) { var z = o.s * t.show; stamp(i ? 'wet' : 'astro', o.pos, o.f, o.up, z, z, z); });
          else if (t.seen) stamp(t.kind, t.pos, t.f, t.up, s / Math.sqrt(t.long || 1), s / Math.sqrt(t.long || 1), s * (t.long || 1), t.tint);
          if (t.seen && t.wide) dress(t, s);
        });
        if (herd.on && herd.s > 0.02) stamp('cow', herd.pos, herd.f, herd.up, herd.s, herd.s, herd.s);
        bits = bits.filter(function (b) { if (!b.of.may) b.life = Math.min(b.life, b.age + 0.5); return (b.age += dt) < b.life; });   // nothing is left floating without its owner
        var toEye = P.set(0, 0, 1).applyQuaternion(face);
        bits.forEach(function (b) {
          if (!still) { b.p.addScaledVector(b.v, dt); if (b.k === 'star' && !b.long) b.v.multiplyScalar(1 - 1.2 * dt); }
          var s = b.s * smooth(b.age * 6) * smooth((b.life - b.age) * 2);
          if (b.up) stamp(b.k, b.p, W.set(-b.p.z, 0, b.p.x).normalize(), b.up, s, s, s, b.c);
          else if (b.long) stamp('star', b.p, b.long, over, s * 0.5, s * 0.5, s * 14, b.c);
          else stamp(b.k, b.p, toEye, over, s, s, s, b.c);
        });
        for (var k in K) { var m = K[k]; m.count = count[k] || 0; m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; if (m.tint) m.instanceColor.needsUpdate = true; } }
        if (chosenFor > 0) { if (!tag.querySelector('button:hover, button:focus')) chosenFor -= dt; busy = true; }
        if (api.visit) api.visit.frame(dt);
        drawTag();
        if (busy && !still) ctx.wake();
      },
      tap: function (x, y, finger) {
        if (document.body.classList.contains('ambient')) return false;
        var best = null, near = 1e9;
        toys.forEach(function (t) {
          if (!t.seen || t.show < 0.5) return;
          var p = onScreen(t), d = p ? Math.hypot(p.x - x, p.y - y) : 1e9;
          if (d < Math.max(finger ? 24 : 15, p ? p.r : 0) && d < near) { near = d; best = t; }
        });
        if (!best || best === luna && luna.out) return false;
        if (best.act < 0) play(best);
        return true;
      },
      list: toys
    };
    return api;
  };
})();
