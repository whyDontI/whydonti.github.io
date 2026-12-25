/* Small low-poly models of the things we follow, and their orbit lines.
   Models face +Z (the way they fly) with +Y away from the Earth. They are far larger than life so they can be seen. */
window.BO = window.BO || {};
(function () {
  var rgb = BO.rgb;
  var WHITE = rgb('#f4ede6'), GREY = rgb('#b9b1bd'), DARK = rgb('#6f6780'), GOLD = rgb('#e8a24e'), GOLD2 = rgb('#d98d45'), BLUE = rgb('#5a6fb0'), BLUE2 = rgb('#4b5d9c'), SILVER = rgb('#d9d6e2'), WINDOW = rgb('#ffe2ae');

  function box(w, h, d, x, y, z, color, glow) {
    var g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return { geo: g, color: color, glow: glow };
  }
  /* A tube along x, y or z */
  function tube(r0, r1, len, axis, x, y, z, color, sides) {
    var g = new THREE.CylinderGeometry(r0, r1, len, sides || 8);
    if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(Math.PI / 2);
    g.translate(x, y, z); return { geo: g, color: color };
  }
  function ball(r, x, y, z, color, glow) { var g = new THREE.IcosahedronGeometry(r, 0); g.translate(x, y, z); return { geo: g, color: color, glow: glow }; }

  /* A solar wing made of tilted strips, so it catches the light in facets */
  function wing(list, x, y, z, w, len, dir, a, b) {
    for (var i = 0; i < 5; i++) list.push(box(w, 0.035, len / 5 * 0.93, x, y, z + dir * (0.18 + len * (i + 0.5) / 5), i % 2 ? a : b));
    list.push(box(0.05, 0.06, len + 0.2, x, y, z + dir * (len / 2 + 0.1), GREY));
  }

  /* A row of flat panels out to each side: x where they start, n panels of width w and depth d */
  function sideWings(list, x, y, z, n, w, d) {
    [-1, 1].forEach(function (s) {
      list.push(tube(0.04, 0.04, 0.4, 'x', s * (x + 0.1), y, z, GREY, 5));
      for (var i = 0; i < n; i++) list.push(box(w * 0.94, 0.04, d, s * (x + 0.25 + w * (i + 0.5)), y, z, i % 2 ? BLUE : BLUE2));
    });
  }

  var BUILD = {
    iss: function () {
      var p = [box(7.2, 0.2, 0.2, 0, 0.24, 0, GREY)];
      [-3.4, -2.5, 2.5, 3.4].forEach(function (x) { [-1, 1].forEach(function (d) { wing(p, x, 0.26, 0, 0.66, 2.1, d, GOLD, GOLD2); }); });
      [-1.15, 1.15].forEach(function (x) { p.push(box(0.55, 0.04, 1.35, x, 0.12, -0.85, WHITE)); });
      p.push(tube(0.25, 0.25, 1.5, 'z', 0, -0.08, 0.55, WHITE), tube(0.22, 0.27, 1.3, 'z', 0, -0.08, -0.9, SILVER), tube(0.17, 0.22, 0.8, 'z', 0, -0.08, -1.95, WHITE));
      p.push(tube(0.23, 0.23, 1.25, 'x', 0.72, -0.08, 1.12, WHITE), tube(0.21, 0.21, 0.85, 'x', -0.6, -0.08, 1.12, SILVER));
      p.push(tube(0.2, 0.2, 0.6, 'y', 0, -0.48, 0.35, WHITE), tube(0.13, 0.19, 0.34, 'y', 0, -0.88, 0.35, DARK));
      p.push(box(1.3, 0.03, 0.34, 0, -0.06, -1.7, BLUE));
      [0.2, 0.55, 0.9].forEach(function (z) { p.push(box(0.53, 0.09, 0.12, 0, -0.06, z, WINDOW, 0.9)); });
      p.push(ball(0.06, -3.75, 0.24, 0, rgb('#ff9a8a'), 0.9), ball(0.06, 3.75, 0.24, 0, rgb('#a8e6b8'), 0.9));
      return p;
    },
    hubble: function () {
      var p = [tube(0.52, 0.52, 2.1, 'z', 0, 0, 0.55, SILVER, 10), tube(0.68, 0.68, 1.15, 'z', 0, 0, -1.0, WHITE, 10), tube(0.54, 0.68, 0.16, 'z', 0, 0, -0.35, GREY, 10)];
      p.push(tube(0.43, 0.43, 0.04, 'z', 0, 0, 1.62, rgb('#4a3f66'), 10));
      var lid = new THREE.CylinderGeometry(0.53, 0.53, 0.06, 10); lid.rotateX(Math.PI / 2); lid.translate(0, 0.53, 0); lid.rotateX(-1.15); lid.translate(0, 0.52, 1.62);
      p.push({ geo: lid, color: SILVER });
      [-1, 1].forEach(function (s) {
        p.push(tube(0.05, 0.05, 0.8, 'x', s * 0.85, 0, 0, GREY, 5));
        for (var i = 0; i < 4; i++) p.push(box(0.92, 0.04, 0.58, s * 1.62, 0, -0.93 + i * 0.62, i % 2 ? BLUE : BLUE2));
        p.push(tube(0.03, 0.03, 0.8, 'y', 0, s * 0.95, -0.3, GREY, 5), ball(0.14, 0, s * 1.38, -0.3, WHITE));
        p.push(box(0.1, 0.1, 1.0, s * 0.62, 0.3, -1.0, GOLD));
      });
      p.push(tube(0.55, 0.62, 0.1, 'z', 0, 0, -1.62, GOLD, 10), ball(0.07, 0, 0.72, -1.3, WINDOW, 1));
      return p;
    },
    tiangong: function () {
      var p = [tube(0.27, 0.27, 1.5, 'z', 0, 0, -0.6, WHITE), tube(0.36, 0.36, 1.1, 'z', 0, 0, -1.8, SILVER), tube(0.36, 0.27, 0.18, 'z', 0, 0, -1.2, GREY)];
      p.push(ball(0.36, 0, 0, 0.35, SILVER), tube(0.2, 0.24, 1.0, 'z', 0, 0, 1.1, GREY), tube(0.28, 0.28, 0.5, 'z', 0, 0, 1.75, WHITE));
      [-1, 1].forEach(function (s) {
        p.push(tube(0.3, 0.3, 2.3, 'x', s * 1.6, 0, 0.35, WHITE), tube(0.33, 0.33, 0.4, 'x', s * 2.4, 0, 0.35, SILVER), box(0.12, 0.12, 0.3, s * 2.85, 0, 0.35, GREY));
        wing(p, s * 2.95, 0, 0.35, 0.62, 2.0, 1, BLUE, GOLD2); wing(p, s * 2.95, 0, 0.35, 0.62, 2.0, -1, BLUE, GOLD2);
        [0.9, 1.4, 1.9].forEach(function (x) { p.push(box(0.12, 0.09, 0.62, s * x, 0, 0.35, WINDOW, 0.8)); });
        for (var i = 0; i < 3; i++) p.push(box(0.5, 0.035, 0.42, s * (0.62 + i * 0.52), 0, -1.8, i % 2 ? BLUE : BLUE2));
      });
      p.push(tube(0.2, 0.22, 0.7, 'y', 0, -0.62, 0.35, WHITE));
      return p;
    },
    /* A bundle of telescopes on a gold box */
    astrosat: function () {
      var p = [box(1.1, 0.9, 1.2, 0, -0.1, -0.5, GOLD), box(1.16, 0.1, 1.26, 0, 0.38, -0.5, GREY), box(0.5, 0.5, 0.06, 0, -0.1, -1.13, DARK)];
      p.push(tube(0.24, 0.24, 1.7, 'z', -0.27, 0.1, 0.9, SILVER), tube(0.24, 0.24, 1.7, 'z', 0.27, 0.1, 0.9, SILVER), tube(0.17, 0.2, 1.3, 'z', 0, -0.36, 0.7, WHITE));
      [-0.27, 0.27].forEach(function (x) { p.push(tube(0.18, 0.18, 0.04, 'z', x, 0.1, 1.76, rgb('#4a3f66'))); });
      sideWings(p, 0.62, -0.1, -0.5, 3, 0.62, 0.95);
      p.push(ball(0.07, 0, 0.5, -0.9, WINDOW, 1));
      return p;
    },
    /* A radar with a big round golden net held out on an arm */
    nisar: function () {
      var p = [box(0.9, 1.1, 0.9, 0, -0.2, -0.9, GOLD), box(0.96, 0.3, 0.96, 0, 0.1, -0.9, WHITE), box(0.5, 0.12, 0.7, 0, -0.82, -0.9, SILVER)];
      p.push(box(0.09, 0.09, 1.5, 0, 0.4, 0.2, GREY), box(0.09, 0.9, 0.09, 0, 0.8, 0.95, GREY));
      p.push(tube(1.5, 1.5, 0.05, 'y', 0, 1.28, 0.95, GOLD2, 12), tube(1.28, 1.28, 0.08, 'y', 0, 1.28, 0.95, rgb('#f3cf8d'), 12), tube(0.3, 0.3, 0.12, 'y', 0, 1.28, 0.95, GOLD, 8));
      sideWings(p, 0.5, -0.1, -0.9, 3, 0.66, 0.8);
      p.push(ball(0.07, 0, 0.36, -1.3, WINDOW, 1));
      return p;
    },
    /* One large camera looking down */
    cartosat: function () {
      var p = [tube(0.62, 0.62, 0.9, 'y', 0, 0.2, 0, GOLD, 6), tube(0.66, 0.66, 0.12, 'y', 0, 0.68, 0, GREY, 6), tube(0.4, 0.46, 1.0, 'y', 0, -0.7, 0, SILVER, 10), tube(0.34, 0.34, 0.04, 'y', 0, -1.21, 0, rgb('#4a3f66'), 10)];
      sideWings(p, 0.6, 0.25, 0, 3, 0.6, 1.0);
      p.push(tube(0.2, 0.05, 0.22, 'z', 0, 0.2, 0.68, WHITE), ball(0.07, 0, 0.82, 0, WINDOW, 1));
      return p;
    }
  };

  BO.buildModel = function (id) {
    return new THREE.Mesh(BO.mergeGeos(BUILD[id]()), BO.cozyMaterial({ model: true }));
  };

  /* Orbit line: a thin ribbon that always faces the camera and fades towards the far side of the lap */
  BO.OrbitLine = function (color, steps) {
    var n = steps + 1, g = new THREE.BufferGeometry(), idx = [], side = new Float32Array(n * 2), along = new Float32Array(n * 2);
    this.pos = new Float32Array(n * 6); this.dir = new Float32Array(n * 6);
    for (var i = 0; i < n; i++) {
      side[i * 2] = -1; side[i * 2 + 1] = 1; along[i * 2] = along[i * 2 + 1] = i / steps;
      if (i < steps) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('dir', new THREE.BufferAttribute(this.dir, 3));
    g.setAttribute('side', new THREE.BufferAttribute(side, 1));
    g.setAttribute('along', new THREE.BufferAttribute(along, 1));
    this.geo = g;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { color: { value: new THREE.Color(color) }, strength: { value: 1 } },
      vertexShader: [
        'attribute vec3 dir; attribute float side, along; varying float vA; varying float vS;',
        'void main(){',
        '  vec3 toCam = cameraPosition - position; float d = length(toCam);',
        '  vec3 p = position + normalize(cross(dir, toCam)) * side * clamp(d * 0.0022, 0.03, 1.1);',
        '  float away = abs(along - 0.5) * 2.0;',
        '  vA = pow(1.0 - away, 0.8) * mix(0.55, 1.0, step(along, 0.5)) * smoothstep(3.0, 14.0, d); vS = side;',
        '  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: 'uniform vec3 color; uniform float strength; varying float vA; varying float vS; void main(){ gl_FragColor = vec4(color, vA * strength * 0.75 * (1.0 - vS * vS * 0.7)); }'
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
    this.steps = steps;
  };
  BO.OrbitLine.prototype.set = function (pts) {
    for (var i = 0; i < pts.length; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], p = pts[i];
      for (var k = 0; k < 2; k++) {
        var o = i * 6 + k * 3;
        this.pos[o] = p.x; this.pos[o + 1] = p.y; this.pos[o + 2] = p.z;
        this.dir[o] = b.x - a.x; this.dir[o + 1] = b.y - a.y; this.dir[o + 2] = b.z - a.z;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.dir.needsUpdate = true;
  };

  /* A soft ring on the ground right below the followed object */
  BO.buildSpot = function (color) {
    var m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: { color: { value: new THREE.Color(color) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 color; varying vec2 vUv; void main(){ float d = length(vUv); float a = exp(-pow((d - 0.7) / 0.09, 2.0)) * 0.5 + exp(-d * d * 60.0) * 0.7; gl_FragColor = vec4(color, a * step(d, 1.0)); }'
    });
    var spot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), m); spot.renderOrder = 2;
    return spot;
  };
})();
