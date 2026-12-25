/* Tiny Nikhil in Bengaluru, busy with one of four things, picked at random on each visit.
   Everything stands on a little stage: +Y is up, +X east and +Z south, which is where the camera looks from. */
window.BO = window.BO || {};
(function () {
  var R = BO.R, SIZE = 0.42, HOME = [12.97, 77.45], CLEAR = 2;       // stage units to scene units, place, degrees kept free of trees
  var UPPER = 0.32, WAVE = 3.6;                                      // upper arm length, seconds of waving
  var SKIN = '#c99470', HAIR = '#33272b', METAL = '#b9a58c', STUBBLE = '#8f6c5b', PAPER = '#fffaf0', PAPER2 = '#f4e6cd', CREAM = '#f6ead9', WOOD = '#c08a5e', WOOD2 = '#a9744f';
  var DARK = '#33323f', STEEL = '#8d8a9c', AMBER = '#ffb36b', LEAF = '#6a9f55', LEAF2 = '#7fae5a', SOIL = '#a5765a', GRASS = '#86b060';

  /* True close to the stage, so nothing else grows there */
  BO.nearHome = function (lat, lon, more) { return Math.hypot(lat - HOME[0], (lon - HOME[1]) * 0.97) < CLEAR + (more || 0); };

  /* ---- Shapes ---- */
  function put(g, color, x, y, z, o) {
    o = o || {};
    if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz);
    g.translate(x, y, z);
    return { geo: g, color: BO.rgb(color), glow: o.glow };
  }
  function box(w, h, d, color, x, y, z, o) { return put(new THREE.BoxGeometry(w, h, d), color, x, y, z, o); }
  /* A box with its edges cut off, for a softer, toy-like look */
  function soft(w, h, d, b, color, x, y, z, o) {
    var g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position.array, half = [w / 2, h / 2, d / 2];
    for (var i = 0; i < p.length; i += 3) {
      var out = [0, 0, 0], len = 0, k, inner = [0, 0, 0];
      for (k = 0; k < 3; k++) {
        var v = p[i + k], edge = Math.abs(v) > half[k] * 0.9;
        inner[k] = (v < 0 ? -1 : 1) * (half[k] - b);
        out[k] = edge ? (v < 0 ? -b : b) : 0; len += out[k] * out[k];
      }
      len = Math.sqrt(len) || 1;
      for (k = 0; k < 3; k++) p[i + k] = inner[k] + out[k] / len * b;
    }
    return put(g, color, x, y, z, o);
  }
  function tube(r0, r1, len, color, x, y, z, o, sides) { return put(new THREE.CylinderGeometry(r0, r1, len, sides || 8), color, x, y, z, o); }
  function ball(r, color, x, y, z, o) { return put(new THREE.IcosahedronGeometry(r, o && o.fine || 0), color, x, y, z, o); }
  function cone(r, h, color, x, y, z, o, sides) { return put(new THREE.ConeGeometry(r, h, sides || 6), color, x, y, z, o); }
  var LYING = { rz: Math.PI / 2 }, AHEAD = { rx: Math.PI / 2 };

  /* ---- Nikhil: origin at the hips, facing +Z ---- */
  function headParts(helmet) {
    var p = [soft(0.98, 0.88, 0.86, 0.2, SKIN, 0, 0.5, 0), soft(0.13, 0.13, 0.12, 0.04, '#bd8562', 0, 0.4, 0.45)];
    [-1, 1].forEach(function (s) {
      /* Frameless glasses: only the shine of the lenses, a thin bridge and the arms */
      p.push(soft(0.35, 0.27, 0.03, 0.012, '#dcae90', s * 0.225, 0.51, 0.435), box(0.1, 0.15, 0.03, '#2a2026', s * 0.22, 0.51, 0.448), box(0.035, 0.045, 0.02, '#ffffff', s * 0.22 + 0.025, 0.55, 0.462));
      p.push(box(0.022, 0.13, 0.012, '#fff7ee', s * 0.225 - 0.11, 0.555, 0.455, { rz: -0.5 }), box(0.03, 0.035, 0.05, METAL, s * 0.41, 0.59, 0.44), box(0.02, 0.022, 0.42, METAL, s * 0.495, 0.59, 0.25));
      p.push(box(0.26, 0.055, 0.05, HAIR, s * 0.24, 0.76, 0.43, { rz: s * 0.015 }));
    });
    p.push(box(0.12, 0.022, 0.025, METAL, 0, 0.56, 0.46));
    if (helmet) {
      p.push(soft(1.22, 0.56, 1.16, 0.27, CREAM, 0, 0.99, -0.04), soft(1.22, 1.16, 0.74, 0.27, CREAM, 0, 0.62, -0.26), soft(1.14, 0.26, 0.36, 0.1, CREAM, 0, 0.09, 0.42));
      p.push(box(0.26, 0.04, 0.6, AMBER, 0, 1.265, -0.04), box(0.3, 0.08, 0.04, DARK, 0, 0.09, 0.6));
      p.push(soft(0.98, 0.09, 0.56, 0.03, DARK, 0, 1.05, 0.72, { rx: -0.12 }));
      [-1, 1].forEach(function (s) { p.push(soft(0.15, 0.74, 0.74, 0.06, CREAM, s * 0.54, 0.47, 0.12), tube(0.1, 0.1, 0.05, AMBER, s * 0.62, 0.62, 0.05, LYING)); });
      return p;
    }
    /* Light stubble, a smile, and a swept head of hair */
    p.push(soft(0.995, 0.26, 0.6, 0.11, STUBBLE, 0, 0.185, 0.14), box(0.4, 0.05, 0.02, STUBBLE, 0, 0.3, 0.43), box(0.24, 0.06, 0.03, '#fff4ea', 0, 0.2, 0.44));
    [-1, 1].forEach(function (s) {
      p.push(box(0.09, 0.05, 0.03, '#fff4ea', s * 0.145, 0.222, 0.44, { rz: s * 0.6 }));
      p.push(box(0.03, 0.2, 0.26, STUBBLE, s * 0.484, 0.33, 0.12), soft(0.1, 0.2, 0.16, 0.04, SKIN, s * 0.53, 0.5, -0.02));
      p.push(soft(0.12, 0.34, 0.6, 0.05, HAIR, s * 0.49, 0.78, -0.12));
    });
    p.push(soft(1.05, 0.26, 0.94, 0.12, HAIR, 0, 0.95, -0.04), soft(1.02, 0.7, 0.3, 0.12, HAIR, 0, 0.66, -0.36));
    p.push(soft(0.66, 0.24, 0.44, 0.1, '#3d3034', 0.14, 1.06, 0.28, { rz: 0.2, rx: -0.12 }), soft(0.42, 0.2, 0.4, 0.09, HAIR, -0.3, 1.0, 0.27, { rz: 0.42 }), soft(0.6, 0.2, 0.44, 0.09, HAIR, 0.1, 1.08, -0.1, { rz: 0.14 }));
    return p;
  }

  /* look: { top, sleeve, legs, shoes, sit, helmet, strap }. Arms bend at the elbow, everything else is one piece. */
  function person(look, mat) {
    var g = new THREE.Group(), p = [soft(0.78, 0.72, 0.5, 0.13, look.top, 0, 0.34, 0), box(0.24, 0.1, 0.26, SKIN, 0, 0.72, 0.02)];
    if (look.collar) p.push(box(0.17, 0.12, 0.05, look.collar, -0.12, 0.64, 0.25, { rz: 0.6 }), box(0.17, 0.12, 0.05, look.collar, 0.12, 0.64, 0.25, { rz: -0.6 }));
    if (look.band) p.push(box(0.8, 0.09, 0.52, look.band, 0, 0.34, 0));
    if (look.strap) p.push(box(0.1, 0.8, 0.54, look.strap, 0, 0.36, 0, { rz: 0.55 }));
    [-1, 1].forEach(function (s) {
      var x = s * 0.2;
      if (look.sit) {
        p.push(soft(0.3, 0.28, 0.72, 0.09, look.legs, s * 0.2, 0.02, 0.28), soft(0.27, look.bare ? 0.3 : 0.56, 0.27, 0.08, look.legs, x, -0.27, 0.52));
        p.push(soft(0.28, 0.18, 0.44, 0.07, look.shoes, x, -0.6, 0.6));
      } else {
        p.push(soft(0.32, 0.36, 0.34, 0.08, look.legs, x, -0.12, 0), soft(0.24, 0.44, 0.24, 0.07, look.bare ? SKIN : look.legs, x, -0.42, 0));
        p.push(soft(0.28, 0.2, 0.46, 0.07, look.shoes, x, -0.68, 0.07));
      }
    });
    g.add(new THREE.Mesh(BO.mergeGeos(p), mat));
    g.head = new THREE.Mesh(BO.mergeGeos(headParts(look.helmet)), mat); g.head.position.y = 0.7; g.add(g.head);
    g.arms = [-1, 1].map(function (s) {
      var up = new THREE.Mesh(BO.mergeGeos([soft(0.25, 0.42, 0.27, 0.08, look.top, 0, -0.14, 0)]), mat);
      var low = [soft(0.2, 0.34, 0.21, 0.06, look.sleeve || SKIN, 0, -0.12, 0), soft(0.21, 0.19, 0.22, 0.07, look.gloves || SKIN, 0, -0.33, 0)];
      if (look.held) low = low.concat(look.held(s));
      var fore = new THREE.Mesh(BO.mergeGeos(low), mat);
      up.position.set(s * 0.47, 0.56, 0); fore.position.y = -UPPER; up.add(fore); up.fore = fore; g.add(up);
      return up;
    });
    return g;
  }
  /* Arm angles: forward swing, sideways swing, elbow bend forward, elbow bend sideways */
  function arm(a, x, z, bend, out) { a.rotation.set(x, 0, z); a.fore.rotation.set(bend, 0, out || 0); }
  /* Mixes the everyday pose with a wave: k from 0 to 1 */
  function waveArm(a, s, k, t, x, z, bend) {
    arm(a, x * (1 - k), z * (1 - k) + s * 2.05 * k, bend * (1 - k), s * k * (0.75 + Math.sin(t * 9) * 0.35));
  }

  /* ---- Things that show up more than once ---- */
  function meadow(r) {
    return [tube(r, r, 0.22, GRASS, 0, -0.11, 0, null, 18), tube(r * 0.97, r * 0.8, 1.5, SOIL, 0, -0.95, 0, null, 18)];
  }
  function slab(w, d, top, side) { return [soft(w, 0.2, d, 0.05, top, 0, -0.1, 0), box(w - 0.14, 1.5, d - 0.14, side, 0, -0.92, 0)]; }
  function flower(p, x, z, color) {
    p.push(tube(0.02, 0.02, 0.26, LEAF, x, 0.12, z, null, 4), ball(0.1, color, x, 0.3, z), ball(0.05, AMBER, x, 0.37, z + 0.03));
  }
  function pine(p, x, z, k) {
    p.push(tube(0.1 * k, 0.13 * k, 0.5 * k, WOOD2, x, 0.2 * k, z, null, 5), cone(0.6 * k, 1.1 * k, '#5f8f6b', x, 0.95 * k, z), cone(0.42 * k, 0.9 * k, '#6f9d6c', x, 1.5 * k, z));
  }
  function pot(p, x, y, z, k) {
    p.push(tube(0.2 * k, 0.15 * k, 0.32 * k, '#d98a6a', x, y + 0.16 * k, z));
    [[0, 0.62, 0, 0], [0.16, 0.52, 0.05, -0.55], [-0.16, 0.52, 0.03, 0.55], [0.02, 0.5, 0.17, 0]].forEach(function (l, i) {
      p.push(cone(0.1 * k, 0.6 * k, i % 2 ? LEAF : LEAF2, x + l[0] * k, y + l[1] * k, z + l[2] * k, { rz: l[3], rx: i === 3 ? 0.5 : 0 }, 5));
    });
  }
  function dumbbell(x, y, z, color, along) {
    var turn = along === 'z' ? AHEAD : LYING, p = [tube(0.04, 0.04, 0.5, STEEL, x, y, z, turn, 6)];
    [-1, 1].forEach(function (s) { p.push(tube(0.16, 0.16, 0.15, color, x + (along === 'z' ? 0 : s * 0.23), y, z + (along === 'z' ? s * 0.23 : 0), turn)); });
    return p;
  }

  /* A lamp built from rings, bottom to top. rings: [radius, ...], turn: how far each ring twists against the last */
  function rings(p, x, y, z, high, radii, colors, sides, turn, glow) {
    var n = radii.length - 1, h = high / n;
    for (var i = 0; i < n; i++) p.push(tube(radii[i + 1], radii[i], h, colors[i % colors.length], x, y + h * (i + 0.5), z, { ry: i * turn, glow: glow }, sides));
  }
  /* Akari: ribbed paper lanterns after Isamu Noguchi. y is the middle, from is where the cord starts */
  function akari(p, x, y, z, high, radii, from) {
    rings(p, x, y - high / 2, z, high, radii, [PAPER, PAPER2], 12, 0, 0.62);
    if (from) p.push(box(0.018, from - y - high / 2, 0.018, DARK, x, (from + y + high / 2) / 2, z), tube(0.05, 0.05, 0.05, DARK, x, y + high / 2 + 0.02, z));
  }
  /* 3D printed table lamp: a coloured shade that shows its layers, on a small foot */
  function printed(p, x, y, z, high, radii, colors, sides, turn) {
    p.push(tube(radii[0] * 0.95, radii[0] * 1.1, 0.06, CREAM, x, y + 0.03, z, null, 10));
    rings(p, x, y + 0.06, z, high, radii, colors, sides, turn, 0.42);
  }
  /* A lucky cat from Japan. Its left paw waves by itself */
  function luckyCat(mat) {
    var g = new THREE.Group(), W = '#fffaf2', RED = '#d2493d', GOLD = '#f0b64a', p = [soft(0.38, 0.4, 0.32, 0.1, W, 0, 0.2, 0), soft(0.44, 0.34, 0.36, 0.1, W, 0, 0.55, 0.01)];
    p.push(tube(0.17, 0.18, 0.05, RED, 0, 0.385, 0.01, null, 10), ball(0.045, GOLD, 0, 0.36, 0.18), soft(0.15, 0.2, 0.04, 0.018, GOLD, 0.04, 0.2, 0.17), box(0.025, 0.11, 0.01, '#a8693f', 0.04, 0.2, 0.193));
    [-1, 1].forEach(function (s) {
      p.push(cone(0.085, 0.15, s < 0 ? '#e8925a' : '#4a4048', s * 0.14, 0.76, 0, { ry: Math.PI / 4 }, 4), cone(0.045, 0.09, '#ffb8c4', s * 0.14, 0.745, 0.035, { ry: Math.PI / 4 }, 4));
      p.push(box(0.055, 0.022, 0.015, DARK, s * 0.1 - 0.021, 0.585, 0.197, { rz: 0.65 }), box(0.055, 0.022, 0.015, DARK, s * 0.1 + 0.021, 0.585, 0.197, { rz: -0.65 }), ball(0.03, '#ffb8c4', s * 0.15, 0.51, 0.18), soft(0.13, 0.09, 0.16, 0.035, W, s * 0.11, 0.045, 0.15));
    });
    p.push(box(0.035, 0.025, 0.02, '#e88a96', 0, 0.54, 0.197), box(0.05, 0.015, 0.012, DARK, 0, 0.5, 0.197), soft(0.13, 0.15, 0.13, 0.04, '#e8925a', -0.13, 0.66, 0.075), soft(0.1, 0.2, 0.12, 0.04, W, -0.19, 0.24, 0.08));
    p.push(tube(0.26, 0.28, 0.05, RED, 0, -0.02, 0.02, null, 12));
    g.add(new THREE.Mesh(BO.mergeGeos(p), mat));
    g.paw = new THREE.Mesh(BO.mergeGeos([soft(0.11, 0.3, 0.11, 0.04, W, 0, 0.14, 0), soft(0.13, 0.12, 0.15, 0.045, W, 0, 0.31, 0.025), box(0.07, 0.05, 0.01, '#ffb8c4', 0, 0.31, 0.102)]), mat);
    g.paw.position.set(0.235, 0.34, 0.05); g.add(g.paw);
    return g;
  }

  /* ---- The four scenes. Each returns { yaw, lamp: [x, y, z, reach], pose(t, dt, hi, wave) } ----
     hi goes from 0 (busy) to 1 (looking at the visitor), wave the same for the arm. */
  var SCENES = {
    code: function (root, mat) {
      var WALL = '#eecdb9', WALL2 = '#d9b3bd', p = slab(5, 4.6, '#d7a678', '#8a6a86'), i;
      for (i = -2; i <= 2; i++) p.push(box(4.86, 0.012, 0.03, '#bd8c62', 0, 0.004, i * 0.76));
      p.push(box(5, 3.1, 0.16, WALL, 0, 1.5, -2.22), box(0.16, 3.1, 4.44, WALL2, -2.42, 1.5, 0.08));
      p.push(box(5, 0.09, 0.22, CREAM, 0, 3.08, -2.22), box(0.22, 0.09, 4.5, CREAM, -2.42, 3.08, 0.08), box(4.84, 0.18, 0.05, CREAM, 0.08, 0.1, -2.12), box(0.05, 0.18, 4.4, CREAM, -2.32, 0.1, 0.08));
      p.push(tube(1.35, 1.35, 0.04, '#8fb8a6', 0.35, 0.02, 0.1, null, 16), tube(1.05, 1.05, 0.05, '#f0dcc0', 0.35, 0.025, 0.1, null, 16));
      /* Desk */
      p.push(soft(3.1, 0.13, 1.0, 0.04, WOOD, 0.62, 1.05, -1.6));
      [[-0.8, -1.98], [-0.8, -1.22], [2.04, -1.98], [2.04, -1.22]].forEach(function (l) { p.push(box(0.11, 1.0, 0.11, WOOD2, l[0], 0.5, l[1])); });
      p.push(soft(0.62, 0.62, 0.8, 0.04, CREAM, 1.62, 0.68, -1.6), box(0.2, 0.05, 0.05, AMBER, 1.62, 0.82, -1.18), box(0.2, 0.05, 0.05, AMBER, 1.62, 0.54, -1.18));
      /* Monitor with a few lines of code */
      p.push(box(0.5, 0.04, 0.3, DARK, 0.2, 1.13, -1.85), box(0.1, 0.4, 0.07, DARK, 0.2, 1.3, -1.9), soft(1.66, 1.0, 0.1, 0.03, DARK, 0.2, 1.95, -1.86), box(1.52, 0.86, 0.02, '#3a4a86', 0.2, 1.95, -1.802, { glow: 0.02 }));
      [[0, 0.42, '#ffb36b'], [0.16, 0.66, '#9ddf9f'], [0.16, 0.5, '#a9c6ff'], [0.32, 0.56, '#ff9fae'], [0.16, 0.34, '#ffe2ae'], [0, 0.24, '#ffb36b']].forEach(function (l, n) {
        p.push(box(l[1], 0.055, 0.02, l[2], -0.44 + l[0] + l[1] / 2, 2.27 - n * 0.125, -1.788, { glow: 0.3 }));
      });
      /* Laptop, turned a little towards the chair */
      var lap = -0.42, lx = 1.3, lz = -1.45;
      p.push(box(0.78, 0.045, 0.5, '#c9c6d4', lx, 1.14, lz, { ry: lap }), box(0.64, 0.012, 0.22, DARK, lx - 0.02, 1.168, lz - 0.05, { ry: lap }));
      [[0.78, 0.52, 0.04, '#c9c6d4', 0, 0], [0.7, 0.44, 0.02, '#4a5a94', 0.026, 0.03], [0.36, 0.05, 0.02, '#9ddf9f', 0.04, 0.3], [0.5, 0.05, 0.02, '#ffe2ae', 0.04, 0.3]].forEach(function (l, n) {
        var g = new THREE.BoxGeometry(l[0], l[1], l[2]); g.translate(n > 1 ? -0.08 * (4 - n) : 0, 0.27 + (n === 2 ? 0.1 : n === 3 ? -0.04 : 0), l[4]); g.rotateX(-0.22); g.translate(0, 0, -0.25);
        p.push(put(g, l[3], lx, 1.15, lz, { ry: lap, glow: l[5] }));
      });
      p.push(box(0.72, 0.035, 0.24, CREAM, 0.2, 1.13, -1.34), soft(0.13, 0.05, 0.18, 0.02, CREAM, 0.72, 1.14, -1.34));
      p.push(tube(0.09, 0.08, 0.18, AMBER, -0.35, 1.2, -1.36), box(0.03, 0.1, 0.09, AMBER, -0.47, 1.2, -1.36));
      /* Desk lamp */
      p.push(tube(0.13, 0.15, 0.05, DARK, 1.92, 1.14, -1.86), tube(0.025, 0.025, 0.72, DARK, 1.92, 1.48, -1.86), cone(0.24, 0.28, AMBER, 1.86, 1.88, -1.8, { rz: -0.2 }, 8), ball(0.1, '#fff1c4', 1.84, 1.74, -1.78, { glow: 1 }));
      /* Shelf with books, a tiny globe and a little cactus */
      p.push(box(1.5, 0.07, 0.36, WOOD, 1.5, 2.42, -1.96));
      [['#d2493d', 0.36], ['#5a6fb0', 0.42], ['#e8a24e', 0.33], ['#6a9a62', 0.4], ['#f4ede6', 0.36]].forEach(function (b, n) { p.push(box(0.09, b[1], 0.24, b[0], 0.88 + n * 0.105, 2.455 + b[1] / 2, -1.96)); });
      p.push(ball(0.17, '#3f8795', 1.68, 2.68, -1.95, { fine: 1 }), ball(0.09, LEAF2, 1.72, 2.74, -1.84), tube(0.03, 0.09, 0.08, WOOD2, 1.68, 2.49, -1.95), tube(0.09, 0.07, 0.13, '#d98a6a', 2.05, 2.52, -1.95), soft(0.12, 0.24, 0.12, 0.04, LEAF, 2.05, 2.69, -1.95));
      /* Window, a picture of a mountain road, plant, books on the floor */
      p.push(box(0.08, 1.3, 1.34, CREAM, -2.32, 1.85, -0.75), box(0.04, 1.1, 1.14, '#a9d3e8', -2.275, 1.85, -0.75, { glow: 0.1 }), box(0.05, 1.1, 0.06, CREAM, -2.25, 1.85, -0.75), box(0.05, 0.06, 1.14, CREAM, -2.25, 1.85, -0.75), box(0.24, 0.07, 1.46, CREAM, -2.24, 1.17, -0.75));
      p.push(box(0.05, 0.94, 0.8, WOOD2, -2.32, 1.9, 1.1), box(0.03, 0.8, 0.66, '#f3c19a', -2.29, 1.9, 1.1), cone(0.3, 0.5, '#7d6f9c', -2.27, 1.77, 1.02, null, 4), cone(0.2, 0.34, '#94a8c8', -2.24, 1.69, 1.28, null, 4), tube(0.08, 0.08, 0.02, '#fff1c4', -2.26, 2.16, 1.26, LYING));
      pot(p, -1.86, 0, -1.72, 1.7);
      /* Paper lanterns hanging from little wall arms, and a tall one on the floor */
      p.push(box(1.12, 0.07, 0.07, WOOD2, -1.84, 3.0, -0.35), box(0.95, 0.07, 0.07, WOOD2, -1.92, 3.0, 1.45), box(0.07, 0.07, 0.95, WOOD2, -0.72, 3.0, -1.7));
      akari(p, -1.36, 2.28, -0.35, 0.92, [0.12, 0.34, 0.46, 0.51, 0.51, 0.46, 0.34, 0.12], 3.0);
      akari(p, -0.72, 2.72, -1.28, 0.34, [0.14, 0.36, 0.47, 0.36, 0.14], 3.0);
      akari(p, -1.5, 2.42, 1.45, 0.78, [0.1, 0.2, 0.15, 0.25, 0.17, 0.25, 0.15, 0.2, 0.1], 3.0);
      akari(p, 2.08, 0.74, 0.25, 1.24, [0.2, 0.24, 0.21, 0.25, 0.21, 0.25, 0.21, 0.24, 0.2]);
      [[-0.15, 0.15], [0.15, 0.15], [0, -0.17]].forEach(function (l) { p.push(box(0.03, 0.16, 0.03, DARK, 2.08 + l[0], 0.07, 0.25 + l[1])); });
      /* A low cabinet for the lucky cat, between two printed lamps. More lamps on the desk and the windowsill */
      p.push(soft(0.56, 0.54, 1.75, 0.04, WOOD, -2.0, 0.37, 1.05), box(0.03, 0.4, 0.8, CREAM, -1.71, 0.37, 0.63), box(0.03, 0.4, 0.8, CREAM, -1.71, 0.37, 1.47), box(0.03, 0.1, 0.03, AMBER, -1.7, 0.4, 0.95), box(0.03, 0.1, 0.03, AMBER, -1.7, 0.4, 1.15), box(0.4, 0.12, 1.5, WOOD2, -2.02, 0.05, 1.05));
      printed(p, -2.0, 0.64, 0.45, 0.62, [0.13, 0.19, 0.22, 0.21, 0.17, 0.14, 0.15, 0.19], ['#f2937e', '#f7a48f'], 6, 0.2);
      printed(p, -2.0, 0.64, 1.65, 0.46, [0.1, 0.19, 0.23, 0.24, 0.23, 0.19, 0.1], ['#8fc7c0', '#a3d5cd'], 8, 0.14);
      printed(p, 1.98, 1.115, -1.34, 0.5, [0.12, 0.17, 0.13, 0.18, 0.14, 0.19, 0.15, 0.2], ['#c0a8ec', '#cfbaf3'], 7, 0.12);
      p.push(tube(0.07, 0.09, 0.17, CREAM, -2.2, 1.29, -0.75), tube(0.05, 0.16, 0.1, '#ff9a5c', -2.2, 1.42, -0.75, { glow: 0.5 }, 10));
      /* String lights */
      for (i = 0; i < 9; i++) p.push(ball(0.06, ['#ffe2ae', '#ffb8a0', '#ffe2ae'][i % 3], -2.1 + i * 0.52, 2.88 - Math.sin(i / 8 * Math.PI * 2 % Math.PI) * 0.16, -2.08, { glow: 0.9 }));
      root.add(new THREE.Mesh(BO.mergeGeos(p), mat));
      var cat = luckyCat(mat); cat.position.set(-1.98, 0.69, 1.05); cat.rotation.y = 0.95; cat.scale.setScalar(1.12); root.add(cat);

      var chair = new THREE.Group(), c = [soft(0.86, 0.15, 0.8, 0.06, '#7a8fc0', 0, 0.62, 0.04), soft(0.8, 0.86, 0.15, 0.07, '#7a8fc0', 0, 1.12, -0.42), tube(0.05, 0.05, 0.5, STEEL, 0, 0.34, 0)];
      for (i = 0; i < 5; i++) c.push(box(0.09, 0.07, 0.46, DARK, Math.sin(i * 1.257) * 0.2, 0.09, Math.cos(i * 1.257) * 0.2, { ry: i * 1.257 }));
      chair.add(new THREE.Mesh(BO.mergeGeos(c), mat));
      var me = person({ top: '#9cc3ea', sleeve: '#9cc3ea', legs: '#44507c', shoes: CREAM, collar: '#c3dcf5', sit: true }, mat);
      me.position.y = 0.82; chair.add(me); chair.position.set(0.3, 0, -0.52); root.add(chair);
      return {
        yaw: 0.62, lamp: [-0.1, 2.5, 0.6, 4.2],
        pose: function (t, dt, hi, wave) {
          cat.paw.rotation.x = 0.28 + Math.sin(t * 3.2) * 0.4;
          chair.rotation.y = Math.PI * (1 - hi) + 0.62 * hi + Math.sin(t * 0.5) * 0.05 * (1 - hi);
          var glance = Math.max(0, Math.sin(t * 0.33) - 0.75) * 4 * (1 - hi);         // now and then a look over the shoulder
          me.head.rotation.set((0.07 + Math.sin(t * 1.3) * 0.025) * (1 - hi), -glance, Math.sin(t * 2) * 0.05 * wave);
          me.head.position.y = 0.7 + Math.sin(t * 2.1) * 0.012;
          arm(me.arms[0], -0.75, 0.18, -0.72 + Math.max(0, Math.sin(t * 13)) * 0.14 * (1 - hi));
          waveArm(me.arms[1], 1, wave, t, -0.75, -0.18, -0.72 + Math.max(0, Math.sin(t * 11 + 2)) * 0.14 * (1 - hi));
        }
      };
    },

    ride: function (root, mat) {
      var p = meadow(3.1), PATH = 2.15, i, a;
      p.push(tube(2.72, 2.76, 0.06, '#d9b98a', 0, 0.02, 0, null, 24), tube(1.55, 1.6, 0.14, '#7fa95c', 0, 0.05, 0, null, 18));
      for (i = 0; i < 16; i++) { a = i * 2.4; p.push(ball(0.06 + (i % 3) * 0.03, i % 2 ? '#c2b0a0' : '#a99a94', Math.cos(a) * (i % 2 ? 2.78 : 1.6), 0.08, Math.sin(a) * (i % 2 ? 2.78 : 1.6))); }
      /* Camp in the middle: tent, fire, pines */
      var tent = new THREE.CylinderGeometry(0.72, 0.72, 1.25, 3); tent.rotateX(Math.PI / 2); tent.rotateZ(Math.PI); tent.scale(1, 1.0, 1);
      p.push(put(tent, '#e8925a', -0.42, 0.48, -0.42, { ry: 0.5 }));
      var door = new THREE.CylinderGeometry(0.44, 0.44, 0.04, 3); door.rotateX(Math.PI / 2); door.rotateZ(Math.PI); door.translate(0, -0.1, 0.63);
      p.push(put(door, '#5b3a4a', -0.42, 0.46, -0.42, { ry: 0.5 }));
      pine(p, -0.9, 0.55, 0.62); pine(p, 0.75, -0.95, 0.9); pine(p, 1.12, -0.35, 0.62);
      p.push(tube(0.05, 0.05, 0.42, WOOD2, 0.62, 0.18, 0.62, { rz: Math.PI / 2, ry: 0.5 }), tube(0.05, 0.05, 0.42, WOOD2, 0.62, 0.2, 0.62, { rz: Math.PI / 2, ry: -0.7 }));
      p.push(cone(0.15, 0.36, '#ff9a4d', 0.62, 0.42, 0.62, { glow: 0.9 }, 5), cone(0.08, 0.22, '#ffe08a', 0.64, 0.38, 0.68, { glow: 0.9 }, 5));
      for (i = 0; i < 6; i++) p.push(ball(0.08, '#9a8f98', 0.62 + Math.cos(i * 1.05) * 0.28, 0.14, 0.62 + Math.sin(i * 1.05) * 0.28));
      flower(p, -2.85, 0.6, '#fff3e4'); flower(p, 2.4, 1.72, '#ffb8c4'); flower(p, 0.4, 2.92, '#ffd98a'); flower(p, -1.6, -2.45, '#d9ccff');
      root.add(new THREE.Mesh(BO.mergeGeos(p), mat));

      /* Royal Enfield Himalayan 411 in white: round lamp, tall screen, tank rails, big front wheel, raised exhaust */
      var pivot = new THREE.Group(), bike = new THREE.Group(), lean = new THREE.Group(), BODY = '#f4f0ec', b = [];
      b.push(soft(0.44, 0.5, 0.62, 0.08, '#4a4956', 0, 0.56, 0.08), box(0.5, 0.05, 0.4, STEEL, 0, 0.66, 0.1), box(0.5, 0.05, 0.4, STEEL, 0, 0.56, 0.1), box(0.12, 0.1, 1.2, DARK, 0, 0.84, -0.1), tube(0.13, 0.13, 0.5, STEEL, 0, 0.44, 0.04, LYING));
      b.push(soft(0.52, 0.38, 0.72, 0.13, BODY, 0, 1.04, 0.3, { rx: 0.12 }), box(0.535, 0.09, 0.34, '#d2493d', 0, 1.05, 0.32, { rx: 0.12 }), soft(0.4, 0.26, 0.42, 0.07, BODY, 0, 0.82, -0.34));
      b.push(soft(0.42, 0.14, 0.56, 0.05, DARK, 0, 1.02, -0.26), soft(0.4, 0.14, 0.44, 0.05, DARK, 0, 1.09, -0.7), box(0.44, 0.04, 0.4, STEEL, 0, 1.08, -1.08));
      [-1, 1].forEach(function (s) {
        b.push(tube(0.03, 0.03, 0.62, DARK, s * 0.31, 1.2, 0.56, { rx: Math.PI / 2 + 0.1 }, 6), tube(0.028, 0.028, 0.4, DARK, s * 0.31, 1.02, 0.84, null, 6));
        b.push(soft(0.27, 0.44, 0.6, 0.06, '#5c5a6b', s * 0.44, 0.82, -0.86), box(0.29, 0.46, 0.06, AMBER, s * 0.44, 0.82, -0.72), box(0.05, 0.08, 0.9, DARK, s * 0.17, 0.45, -0.5, { rx: 0.03 }), box(0.3, 0.05, 0.12, STEEL, s * 0.33, 0.36, -0.02));
      });
      b.push(tube(0.09, 0.11, 0.8, STEEL, 0.29, 0.6, -0.62, { rx: Math.PI / 2 + 0.28 }), box(0.16, 0.08, 0.05, '#ff6b5e', 0, 0.98, -1.25, { glow: 0.7 }), soft(0.3, 0.06, 0.6, 0.02, DARK, 0, 0.93, -0.98, { rx: -0.1 }));
      b.push(soft(0.44, 0.24, 0.24, 0.08, '#c46a4a', 0, 1.24, -1.04), box(0.06, 0.26, 0.26, DARK, 0.12, 1.24, -1.04), box(0.06, 0.26, 0.26, DARK, -0.12, 1.24, -1.04));
      lean.add(new THREE.Mesh(BO.mergeGeos(b), mat));

      function wheel(r) {
        var w = [tube(r, r, 0.17, '#2e2b36', 0, 0, 0, LYING, 16), tube(r * 0.74, r * 0.74, 0.18, '#6a6878', 0, 0, 0, LYING, 16), tube(r * 0.66, r * 0.66, 0.19, '#3d3a48', 0, 0, 0, LYING, 16), tube(0.09, 0.09, 0.24, STEEL, 0, 0, 0, LYING)];
        for (var k = 0; k < 4; k++) w.push(box(0.2, r * 1.34, 0.025, '#b9b5c6', 0, 0, 0, { rx: k * Math.PI / 4 }));
        return new THREE.Mesh(BO.mergeGeos(w), mat);
      }
      var back = wheel(0.43), front = wheel(0.52), steer = new THREE.Group();
      back.position.set(0, 0.43, -0.94);
      var f = [], RAKE = -0.42;
      [-1, 1].forEach(function (s) {
        f.push(tube(0.045, 0.045, 1.0, STEEL, s * 0.15, 0.94, 0.02, { rx: RAKE }, 6), tube(0.035, 0.035, 0.3, DARK, s * 0.42, 1.44, -0.22, LYING, 6));
        f.push(tube(0.018, 0.018, 0.22, DARK, s * 0.38, 1.55, -0.2, null, 5), tube(0.09, 0.09, 0.03, DARK, s * 0.4, 1.68, -0.2, AHEAD));
      });
      f.push(tube(0.03, 0.03, 0.6, DARK, 0, 1.42, -0.2, LYING, 6), tube(0.19, 0.17, 0.16, DARK, 0, 1.2, 0.1, AHEAD, 12), tube(0.155, 0.155, 0.04, '#fff1c4', 0, 1.2, 0.19, { rx: Math.PI / 2, glow: 1 }, 12));
      f.push(box(0.46, 0.5, 0.03, '#bfe0ea', 0, 1.62, 0.04, { rx: -0.35 }), soft(0.24, 0.06, 0.66, 0.02, BODY, 0, 1.0, 0.36, { rx: 0.1 }), soft(0.22, 0.05, 0.56, 0.02, BODY, 0, 0.57 + 0.54, 0.2, { rx: 0.05 }));
      steer.add(new THREE.Mesh(BO.mergeGeos(f), mat)); front.position.set(0, 0.52, 0.22); steer.add(front); steer.position.set(0, 0, 0.78);
      lean.add(back, steer);
      var me = person({ top: '#6d7f9a', sleeve: '#6d7f9a', band: AMBER, legs: '#4a4456', shoes: '#5b4238', gloves: DARK, sit: true, helmet: true }, mat);
      me.position.set(0, 1.12, -0.3); lean.add(me);
      bike.add(lean); bike.rotation.y = Math.PI; bike.position.set(PATH, 0.05, 0); pivot.add(bike); root.add(pivot);
      var yaw = 0.3, spot = Math.PI + yaw + 0.55, speed = 0;
      pivot.rotation.y = spot - 2.6;
      return {
        yaw: yaw, lamp: [0.62, 1.5, 0.8, 3.4],
        /* Rides slow laps. For a visitor it rolls on to the spot that faces them, and stops. */
        pose: function (t, dt, hi, wave, meeting) {
          var gap = ((spot - pivot.rotation.y) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          if (gap > Math.PI * 2 - 0.02) gap = 0;
          var want = meeting ? Math.min(1.9, gap * 1.4) : 0.42;
          speed += (want - speed) * (1 - Math.exp(-4 * dt));
          if (meeting) speed = Math.min(speed, gap * 1.6);
          var by = speed * dt;
          pivot.rotation.y = (pivot.rotation.y + by) % (Math.PI * 2);
          back.rotation.x += by * PATH / 0.43; front.rotation.x += by * PATH / 0.52;
          var go = Math.min(1, speed / 0.42);
          lean.rotation.z = -0.13 * go; steer.rotation.y = 0.2 * go;
          lean.position.y = Math.sin(t * 9) * 0.012 * go;
          me.head.rotation.set(0.02, 0.12 * go - 0.35 * hi * (1 - go), Math.sin(t * 2) * 0.05 * wave);
          arm(me.arms[0], -1.12, 0.1, -0.3);
          waveArm(me.arms[1], 1, wave, t, -1.12, -0.1, -0.3);
          return speed < 0.06;
        },
        rest: spot, pivot: pivot
      };
    },

    gym: function (root, mat) {
      var p = slab(5, 4.6, '#5a5474', '#3f3a56'), i;
      for (i = -2; i <= 2; i++) p.push(box(0.025, 0.012, 4.5, '#6b6488', i * 0.98, 0.004, 0));
      for (i = -2; i <= 2; i++) p.push(box(4.9, 0.012, 0.025, '#6b6488', 0, 0.004, i * 0.9));
      p.push(soft(2.1, 0.06, 1.7, 0.02, '#8a7fb0', 0.35, 0.03, 0.7));
      /* Squat rack with a loaded bar */
      [-1, 1].forEach(function (s) {
        p.push(box(0.14, 2.5, 0.14, AMBER, s * 0.95 - 0.5, 1.25, -1.6), box(0.16, 0.12, 1.0, DARK, s * 0.95 - 0.5, 0.06, -1.5), box(0.12, 0.12, 0.26, DARK, s * 0.95 - 0.5, 1.62, -1.42));
        p.push(tube(0.42, 0.42, 0.13, '#d2493d', s * 1.32 - 0.5, 1.76, -1.4, LYING, 14), tube(0.32, 0.32, 0.12, '#5a6fb0', s * 1.46 - 0.5, 1.76, -1.4, LYING, 14), tube(0.12, 0.12, 0.15, STEEL, s * 1.32 - 0.5, 1.76, -1.4, LYING));
      });
      p.push(box(2.04, 0.14, 0.14, AMBER, -0.5, 2.5, -1.6), tube(0.045, 0.045, 3.4, '#c9c6d4', -0.5, 1.76, -1.4, LYING, 6));
      /* Dumbbell shelf */
      p.push(box(0.5, 0.07, 1.7, DARK, -2.0, 0.92, 0.75, { rz: -0.2 }), box(0.5, 0.07, 1.7, DARK, -2.0, 0.46, 0.75, { rz: -0.2 }));
      [-0.05, 1.55].forEach(function (z) { p.push(box(0.12, 1.0, 0.1, DARK, -2.16, 0.5, z), box(0.5, 0.08, 0.1, DARK, -2.0, 0.05, z)); });
      ['#d2493d', '#e8a24e', '#6a9a62'].forEach(function (c, n) { p = p.concat(dumbbell(-1.96, 1.1, 0.2 + n * 0.54, c), dumbbell(-1.96, 0.64, 0.2 + n * 0.54, ['#5a6fb0', '#8a7fb0', '#6fb9b4'][n])); });
      /* Bench, kettlebells, bottle, towel */
      p.push(soft(0.56, 0.16, 1.5, 0.05, '#d2694f', 1.86, 0.56, -0.9), box(0.4, 0.46, 0.1, DARK, 1.86, 0.25, -1.42), box(0.4, 0.46, 0.1, DARK, 1.86, 0.25, -0.38), box(0.6, 0.03, 0.4, CREAM, 1.86, 0.655, -0.6));
      [[1.85, 0.65, 0.24, '#5a6fb0'], [1.95, 1.3, 0.19, '#6a9a62']].forEach(function (k) { p.push(ball(k[2], k[3], k[0], k[2] * 0.85, k[1], { fine: 1 }), box(k[2] * 1.1, 0.06, 0.07, DARK, k[0], k[2] * 2.15, k[1]), box(0.05, k[2] * 0.7, 0.07, DARK, k[0] - k[2] * 0.5, k[2] * 1.85, k[1]), box(0.05, k[2] * 0.7, 0.07, DARK, k[0] + k[2] * 0.5, k[2] * 1.85, k[1])); });
      p.push(tube(0.09, 0.09, 0.3, '#7fc4d6', 1.2, 0.17, 1.85), tube(0.05, 0.07, 0.09, CREAM, 1.2, 0.36, 1.85));
      pot(p, 2.1, 0, -1.9, 1.3);
      /* Lamp on a pole */
      p.push(tube(0.05, 0.05, 3.0, DARK, 1.35, 1.5, -2.0), box(0.5, 0.06, 0.06, DARK, 1.15, 2.98, -2.0), cone(0.26, 0.26, AMBER, 0.95, 2.86, -2.0, null, 8), ball(0.12, '#fff1c4', 0.95, 2.72, -2.0, { glow: 1 }));
      root.add(new THREE.Mesh(BO.mergeGeos(p), mat));
      var me = person({ top: '#e8785a', legs: '#39365a', shoes: CREAM, bare: true, held: function () { return dumbbell(0, -0.36, 0.06, '#ffc46b', 'z'); } }, mat);
      me.position.set(0.35, 0.84, 0.7); me.rotation.y = 0.35; root.add(me);
      return {
        yaw: 0.42, lamp: [0.7, 2.7, 0.9, 3.3],
        pose: function (t, dt, hi, wave) {
          var a = (1 - Math.cos(t * 1.9)) / 2 * (1 - hi), b = (1 - Math.cos(t * 1.9 + Math.PI)) / 2 * (1 - hi);
          me.position.y = 0.84; me.scale.y = 1 + Math.sin(t * 1.9) * 0.008;
          arm(me.arms[0], -0.12, -0.14, -2.0 * a);
          arm(me.arms[1], -0.12 * (1 - wave), 0.14 + 1.85 * wave, -2.0 * b * (1 - wave), wave * (0.8 + Math.sin(t * 5) * 0.22));
          me.head.rotation.set(-0.03, (0.2 * (a - b)) * (1 - hi), Math.sin(t * 2) * 0.05 * wave);
        }
      };
    },

    garden: function (root, mat) {
      var p = meadow(2.95), i, a;
      /* A pink tabebuia, the kind that fills Bengaluru's streets with blossom */
      p.push(tube(0.14, 0.24, 1.9, '#8a6350', -1.35, 0.9, -1.15, { rz: -0.06 }), tube(0.07, 0.1, 0.9, '#8a6350', -0.95, 1.85, -1.1, { rz: -0.8 }), tube(0.07, 0.1, 0.8, '#8a6350', -1.75, 1.85, -1.1, { rz: 0.75 }));
      [[-1.3, 2.75, -1.15, 0.95, '#f0a9bb'], [-0.5, 2.35, -0.95, 0.68, '#f5bccb'], [-2.05, 2.3, -0.95, 0.72, '#e997ae'], [-1.5, 2.35, -0.45, 0.6, '#f7c9d4'], [-1.0, 2.5, -1.75, 0.68, '#e997ae']].forEach(function (b) { p.push(ball(b[3], b[4], b[0], b[1], b[2], { fine: 1 })); });
      for (i = 0; i < 16; i++) { a = i * 2.4; p.push(box(0.1, 0.015, 0.07, i % 2 ? '#f5bccb' : '#e997ae', -1.2 + Math.cos(a) * (0.35 + i * 0.075), 0.012, -0.8 + Math.sin(a) * (0.35 + i * 0.075), { ry: a })); }
      /* Bench */
      for (i = 0; i < 3; i++) p.push(box(2.1, 0.07, 0.2, WOOD, 0.45, 0.6, -0.42 + i * 0.23), box(2.1, 0.17, 0.06, WOOD, 0.45, 0.85 + i * 0.22, -0.6 - i * 0.03));
      [-0.45, 1.35].forEach(function (x) { p.push(box(0.09, 0.6, 0.6, DARK, x, 0.3, -0.2), box(0.09, 1.3, 0.09, DARK, x, 0.78, -0.62)); });
      /* Pond, stones, bushes, flowers */
      p.push(tube(0.78, 0.78, 0.03, '#8fd0d6', 1.35, 0.012, 1.5, null, 12), tube(0.16, 0.16, 0.03, LEAF, 1.15, 0.035, 1.6, null, 7), tube(0.12, 0.12, 0.03, LEAF2, 1.62, 0.035, 1.3, null, 7), ball(0.07, '#ffb8c4', 1.15, 0.09, 1.6));
      for (i = 0; i < 12; i++) p.push(ball(0.12 + (i % 3) * 0.025, i % 2 ? '#c2b6ba' : '#a99fa8', 1.35 + Math.cos(i * 0.524) * 0.84, 0.05, 1.5 + Math.sin(i * 0.524) * 0.84));
      p.push(ball(0.42, LEAF, 2.2, 0.26, -0.7, { fine: 1 }), ball(0.32, LEAF2, 2.36, 0.2, -0.15, { fine: 1 }), ball(0.36, LEAF2, 0.9, 0.24, -1.95, { fine: 1 }), ball(0.42, LEAF, 0.35, 0.26, -2.2, { fine: 1 }));
      [[-2.2, 0.5, '#fff3e4'], [-1.9, 0.95, '#ffd98a'], [-2.35, 1.05, '#ffb8c4'], [-1.55, 1.5, '#d9ccff'], [-1.95, 1.6, '#fff3e4'], [-1.1, 2.0, '#ffb8a0'], [-0.6, 2.35, '#ffd98a'], [0.15, 2.5, '#ffb8c4'], [2.45, 0.6, '#d9ccff'], [1.6, -1.6, '#ffd98a']].forEach(function (f) { flower(p, f[0], f[1], f[2]); });
      [[-0.15, 1.0], [-0.35, 1.5], [-0.1, 2.0]].forEach(function (s) { p.push(tube(0.24, 0.24, 0.04, '#cfc3c0', s[0], 0.015, s[1], null, 8)); });
      /* Lamp post */
      p.push(tube(0.05, 0.07, 2.2, DARK, 1.95, 1.1, -1.05), box(0.26, 0.34, 0.26, '#fff1c4', 1.95, 2.35, -1.05, { glow: 0.95 }), cone(0.27, 0.22, DARK, 1.95, 2.62, -1.05, { ry: Math.PI / 4 }, 4));
      root.add(new THREE.Mesh(BO.mergeGeos(p), mat));
      var me = person({ top: '#f2d9a8', legs: '#6b7a5c', shoes: '#8a5f48', sit: true, held: function (s) {
        return s < 0 ? [tube(0.1, 0.08, 0.2, CREAM, 0, -0.42, 0.1, { rx: Math.PI / 2 }), tube(0.085, 0.085, 0.02, '#a8693f', 0, -0.42, 0.205, { rx: Math.PI / 2 })] : [];
      } }, mat);
      me.position.set(0.35, 0.8, -0.14); me.rotation.y = 0.12; root.add(me);
      /* A butterfly keeping company */
      var fly = new THREE.Group(), wings = [-1, 1].map(function (s) { var w = new THREE.Mesh(BO.mergeGeos([box(0.17, 0.015, 0.2, '#ffc46b', s * 0.1, 0, 0.02), box(0.11, 0.016, 0.12, '#ff9f7a', s * 0.08, 0, -0.11)]), mat); fly.add(w); return w; });
      root.add(fly);
      return {
        yaw: 0.3, lamp: [1.3, 2.4, 0.9, 3.4],
        pose: function (t, dt, hi, wave) {
          var breath = Math.sin(t * 1.1);
          me.scale.y = 1 + breath * 0.012;
          var sip = Math.pow(Math.max(0, Math.sin(t * 0.35)), 8) * (1 - hi);
          me.head.rotation.set(-0.05 + breath * 0.02, Math.sin(t * 0.27) * 0.3 * (1 - hi) * (1 - sip) + 0.16 * hi, 0.04 + Math.sin(t * 2) * 0.05 * wave);
          arm(me.arms[0], -0.55 - sip * 0.35, 0.22 + sip * 0.1, -1.15 - sip * 0.75);
          waveArm(me.arms[1], 1, wave, t, -0.45, 0.08, -0.55);
          var b = t * 0.5;
          fly.position.set(0.2 + Math.cos(b) * 1.5, 1.7 + Math.sin(t * 1.7) * 0.25, 1.0 + Math.sin(b * 2) * 0.6); fly.rotation.y = -b;
          var flap = 0.25 + Math.abs(Math.sin(t * 11)) * 0.9; wings[0].rotation.z = -flap; wings[1].rotation.z = flap;
        }
      };
    }
  };
  var DOING = { code: 'Writing some code right now.', ride: 'Out riding my Himalayan right now.', gym: 'At the gym right now.', garden: 'Sitting in a garden right now.' };

  /* ---- Standing on the globe ---- */
  BO.Maker = function (globe, jeep, still) {
    var ids = Object.keys(SCENES), asked = /[?&]me=(\w+)/.exec(location.search);
    this.doing = asked && SCENES[asked[1]] ? asked[1] : ids[Math.floor(Math.random() * ids.length)];
    this.words = DOING[this.doing];
    this.lamp = { value: new THREE.Vector3() };
    var mat = BO.cozyMaterial({ lamp: this.lamp }), at = BO.onGlobe(HOME[0], HOME[1], 1, new THREE.Vector3());
    this.stage = new THREE.Group(); this.act = SCENES[this.doing](this.stage, mat);
    mat.uniforms.reach.value = this.act.lamp[3] * SIZE;

    /* Rest on the highest bit of ground below, and let the thick base hide the rest */
    var east = new THREE.Vector3(-at.z, 0, at.x).normalize().negate(), south, n = new THREE.Vector3(), top = 0;
    if (BO.onGlobe(HOME[0], HOME[1] + 1, 1, n).sub(at).dot(east) < 0) east.negate();
    south = new THREE.Vector3().crossVectors(east, at);
    jeep.gather(at);
    for (var i = 0; i < 17; i++) {
      var a = i * Math.PI / 8, r = i ? 1.15 / R : 0;
      top = Math.max(top, jeep.height(n.copy(at).addScaledVector(east, Math.cos(a) * r).addScaledVector(south, Math.sin(a) * r).normalize()));
    }
    this.stage.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, at, south));
    this.stage.position.copy(at).multiplyScalar(top + 0.12); this.stage.scale.setScalar(SIZE);
    globe.add(this.stage);
    jeep.ground.blocks.push(this.stage.position.x, this.stage.position.y, this.stage.position.z, 1.4);
    jeep.patch.at.set(0, 0, 0);

    this.still = still; this.time = 4; this.hi = this.wave = 0; this.meeting = false; this.waved = 0;
    this.middle = this.stage.position.clone().addScaledVector(at, 0.42);
    this.pose(0);
  };
  var M = BO.Maker.prototype;
  M.isStill = function () { return this.still || BO.lite; };
  M.pose = function (dt) { return this.act.pose(this.time, dt, this.hi, this.wave, this.meeting); };
  /* on: a visitor is saying hello, so stop, turn and wave */
  M.meet = function (on) {
    this.meeting = on; this.waved = 0;
    if (!this.isStill()) return;
    this.hi = this.wave = on ? 1 : 0;
    if (on && this.act.pivot) this.act.pivot.rotation.y = this.act.rest;
    this.pose(0);
  };
  M.update = function (dt, seen) {
    this.stage.visible = seen;
    if (!seen) return;
    var l = this.act.lamp; this.stage.localToWorld(this.lamp.value.set(l[0], l[1], l[2]));
    if (this.isStill()) return;
    this.time += dt;
    var ready = this.pose(dt) !== false, k = 1 - Math.exp(-4.5 * dt);
    this.hi += ((this.meeting && ready ? 1 : 0) - this.hi) * k;
    if (this.meeting && this.hi > 0.8) this.waved += dt;
    this.wave += ((this.meeting && this.hi > 0.8 && this.waved < WAVE ? 1 : 0) - this.wave) * k;
  };
})();
