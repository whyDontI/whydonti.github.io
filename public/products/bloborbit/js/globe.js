/* The low-poly Earth: land, sea, trees, mountains, clouds, city lights, plus the space around it */
window.BO = window.BO || {};
(function () {
  var R = BO.R;
  function hash(a, b) { var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
  function rgb(hex) { var c = new THREE.Color(hex); return [c.r, c.g, c.b]; }
  BO.hash = hash; BO.rgb = rgb;

  /* Several coloured shapes in one flat-shaded mesh. `glow` marks parts that shine at night. */
  BO.mergeGeos = function (list) {
    var pos = [], col = [], glow = [];
    list.forEach(function (it) {
      var g = it.geo.index ? it.geo.toNonIndexed() : it.geo, a = g.attributes.position.array;
      for (var i = 0; i < a.length; i += 3) {
        pos.push(a[i], a[i + 1], a[i + 2]);
        col.push(it.color[0], it.color[1], it.color[2]);
        glow.push(it.glow || 0);
      }
    });
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    out.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
    out.computeVertexNormals();
    return out;
  };

  /* One sun for every material */
  var sunDir = BO.sunDir = new THREE.Vector3(1, 0, 0);

  /* Flat, cozy shading. On the ground, day and night follow the real sun height at each spot.
     Orbiting models pass their own `lit` value instead, because sunlight reaches them past the ground's sunset.
     `lamp` is a uniform with a warm light's place in the scene, which shines at night. */
  BO.cozyMaterial = function (opts) {
    opts = opts || {};
    return new THREE.ShaderMaterial({
      uniforms: { sunDir: { value: sunDir }, lit: { value: 1 }, alpha: { value: opts.alpha || 1 }, lamp: opts.lamp || { value: null }, reach: { value: 1 } },
      transparent: !!opts.alpha,
      depthWrite: !opts.alpha,
      defines: opts.model ? { MODEL: '' } : opts.cloud ? { CLOUD: '' } : opts.lamp ? { LAMP: '' } : {},
      vertexShader: [
        'attribute vec3 color; attribute float glow;',
        'varying vec3 vCol, vNor, vPos; varying float vGlow;',
        'void main(){',
        '  vec4 p = vec4(position, 1.0); vec3 n = normal; vCol = color; vGlow = glow;',
        '  #ifdef USE_INSTANCING',
        '    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;',
        '  #endif',
        '  #ifdef USE_INSTANCING_COLOR',
        '    vCol *= instanceColor;',
        '  #endif',
        '  p = modelMatrix * p; vPos = p.xyz; vNor = mat3(modelMatrix) * n;',
        '  gl_Position = projectionMatrix * viewMatrix * p;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 sunDir, lamp; uniform float lit, alpha, reach;',
        'varying vec3 vCol, vNor, vPos; varying float vGlow;',
        'void main(){',
        '  vec3 n = normalize(vNor), up = normalize(vPos), eye = normalize(cameraPosition - vPos);',
        '  float h = dot(up, sunDir), l = max(dot(n, sunDir), 0.0);',
        '  #ifdef MODEL',
        '    float day = lit, dusk = lit * (1.0 - smoothstep(0.0, 0.35, h));',
        '    vec3 night = vCol * (vec3(0.36, 0.30, 0.56) + 0.16 * max(dot(n, up), 0.0));',
        '  #else',
        '    float day = smoothstep(-0.13, 0.13, h), dusk = exp(-pow((h - 0.02) / 0.15, 2.0));',
        '    float moon = 0.8 + 0.5 * max(dot(n, normalize(up + vec3(0.3, 0.5, 0.2))), 0.0);',
        '    vec3 night = mix(vCol * vec3(0.34, 0.24, 0.48), vec3(0.17, 0.105, 0.30), 0.56) * moon;',
        '  #endif',
        '  #ifdef LAMP',
        '    vec3 toLamp = lamp - vPos; float far = length(toLamp) / reach;',
        '    night = mix(night, vCol * vec3(1.06, 0.80, 0.62), (0.5 + 0.5 * max(dot(n, normalize(toLamp)), 0.0)) / (1.0 + 0.45 * far * far));',
        '  #endif',
        '  vec3 sunny = vCol * (vec3(0.60, 0.54, 0.62) + vec3(0.58, 0.48, 0.34) * l);',
        '  sunny = mix(sunny, vCol * vec3(1.12, 0.68, 0.58) + vec3(0.07, 0.02, 0.04), dusk * 0.7);',
        '  vec3 c = mix(night, sunny, day);',
        '  c += vGlow * vec3(1.0, 0.62, 0.28) * (1.0 - day);',
        '  #ifndef MODEL',
        '    float rim = pow(1.0 - max(dot(up, eye), 0.0), 3.0);',
        '    vec3 haze = mix(vec3(0.24, 0.17, 0.46), vec3(0.93, 0.73, 0.68), day);',
        '    c = mix(c, haze, rim * 0.62);',
        '  #endif',
        '  float a = alpha;',
        '  #ifdef CLOUD',
        '    a *= mix(0.42, 1.0, day);',
        '  #endif',
        '  gl_FragColor = vec4(c, a);',
        '}'
      ].join('\n')
    });
  };

  var PAL = {
    sand: rgb('#e6c893'), temperate: ['#7fa763', '#6a9a62', '#8fae5e'].map(rgb), jungle: ['#4f8f5f', '#58996a', '#5f9f5a'].map(rgb),
    desert: ['#e3b878', '#dba968', '#e8c48a'].map(rgb), dry: ['#c2b265', '#b3ae62', '#cdb56a'].map(rgb),
    boreal: ['#5f8f72', '#6d9a78', '#7ba382'].map(rgb), ice: ['#eef1f6', '#e2e8f3', '#f6f3f2'].map(rgb),
    rock: ['#a58f86', '#95838a', '#b09a88'].map(rgb), snow: rgb('#f7f3f0'),
    shallow: rgb('#6fb9b4'), sea: rgb('#3f8795'), deep: rgb('#356f8c')
  };
  var GROUND = ['temperate', 'jungle', 'desert', 'dry', 'boreal', 'ice'];

  function latLonOf(x, y, z) {
    var r = Math.sqrt(x * x + y * y + z * z);
    return [Math.asin(y / r) / BO.RAD, Math.atan2(-z, x) / BO.RAD, r];
  }

  /* Height of the ground above the sea, in scene units */
  function landHeight(lat, lon) {
    var c = BO.map.coast(lat, lon) + 0.2, h;
    if (c < 0) return Math.max(-1.2, c * 0.9);
    h = Math.min(0.85, 0.12 + c * 0.42);
    if (BO.map.mountain(lat, lon) && c > 0.5) h += 0.55 + hash(Math.round(lat * 2), Math.round(lon * 2)) * 0.9;
    return h;
  }

  BO.landHeight = function (lat, lon) { return Math.max(0, landHeight(lat, lon)); };

  function buildLand(detail) {
    var g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position.array, n = p.length;
    var col = new Float32Array(n), glow = new Float32Array(n / 3), i, k;
    var keep = [], hs = [0, 0, 0];
    for (i = 0; i < n; i += 9) {
      var cx = 0, cy = 0, cz = 0;
      for (k = 0; k < 9; k += 3) {
        var x = p[i + k], y = p[i + k + 1], z = p[i + k + 2];
        cx += x; cy += y; cz += z;
        /* Nudge corners a little so the triangles look hand cut. The same corner always moves the same way. */
        var qx = Math.round(x * 5000), qy = Math.round(y * 5000), qz = Math.round(z * 5000), j = 0.42 / detail;
        x += (hash(qx, qy + qz) - 0.5) * j; y += (hash(qy, qz + qx) - 0.5) * j; z += (hash(qz, qx + qy) - 0.5) * j;
        var ll = latLonOf(x, y, z), h = landHeight(ll[0], ll[1]), s = (R + h) / ll[2];
        hs[k / 3] = h;
        p[i + k] = x * s; p[i + k + 1] = y * s; p[i + k + 2] = z * s;
      }
      var top = Math.max(hs[0], hs[1], hs[2]);
      if (top < -0.25) continue;
      var c = latLonOf(cx, cy, cz), type = BO.map.ground(c[0], c[1]), r = hash(i, 7), tone;
      var mean = (hs[0] + hs[1] + hs[2]) / 3;
      if (type === 5) tone = PAL.ice[Math.floor(r * 3)];
      else if (mean < 0.12) tone = PAL.sand;
      else if (top > 2 && Math.abs(c[0]) > 26) tone = PAL.snow;
      else if (top > 1.25) tone = PAL.rock[Math.floor(r * 3)];
      else tone = PAL[GROUND[type]][Math.floor(r * 3)];
      var light = 0.96 + hash(i, 3) * 0.08, g0 = type === 5 ? 0 : BO.map.glow(c[0], c[1]) * 0.4;
      for (k = 0; k < 9; k += 3) {
        col[i + k] = tone[0] * light; col[i + k + 1] = tone[1] * light; col[i + k + 2] = tone[2] * light;
        glow[(i + k) / 3] = g0;
      }
      keep.push(i);
    }
    var P = new Float32Array(keep.length * 9), C = new Float32Array(keep.length * 9), G = new Float32Array(keep.length * 3);
    keep.forEach(function (from, t) {
      P.set(p.subarray(from, from + 9), t * 9); C.set(col.subarray(from, from + 9), t * 9);
      G.set(glow.subarray(from / 3, from / 3 + 3), t * 3);
    });
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(P, 3));
    out.setAttribute('color', new THREE.BufferAttribute(C, 3));
    out.setAttribute('glow', new THREE.BufferAttribute(G, 1));
    out.computeVertexNormals();
    return out;
  }

  function buildSea(detail) {
    var g = new THREE.IcosahedronGeometry(R, detail), p = g.attributes.position.array, col = new Float32Array(p.length);
    for (var i = 0; i < p.length; i += 9) {
      var c = latLonOf(p[i] + p[i + 3] + p[i + 6], p[i + 1] + p[i + 4] + p[i + 7], p[i + 2] + p[i + 5] + p[i + 8]);
      var d = Math.min(1, Math.max(0, -BO.map.coast(c[0], c[1]) / 6)), v = 0.96 + hash(i, 11) * 0.08;
      var a = d < 0.25 ? PAL.shallow : PAL.sea, b = d < 0.25 ? PAL.sea : PAL.deep, t = d < 0.25 ? d * 4 : (d - 0.25) / 0.75;
      for (var k = 0; k < 9; k++) col[i + k] = (a[k % 3] + (b[k % 3] - a[k % 3]) * t) * v;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(p.length / 3), 1));
    g.computeVertexNormals();
    return g;
  }

  /* Many copies of one shape, each standing on the globe: [lat, lon, height, width, tallness, tint, spin] */
  function scatter(geo, mat, spots) {
    var mesh = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D(), Y = new THREE.Vector3(0, 1, 0);
    var spin = new THREE.Quaternion(), c = new THREE.Color();
    spots.forEach(function (s, i) {
      BO.onGlobe(s[0], s[1], R + s[2], o.position);
      o.quaternion.setFromUnitVectors(Y, o.position.clone().normalize());
      o.quaternion.multiply(spin.setFromAxisAngle(Y, s[6]));
      o.scale.set(s[3], s[4], s[3]);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(s[5]));
    });
    mesh.frustumCulled = false;
    return mesh;
  }

  /* Evenly spread spots over the globe */
  /* The spots come in a well mixed order, so drawing only the first part thins them out evenly */
  var MIX = 7919, THIN = 0.45;
  function eachSpot(n, fn, clear) {
    for (var j = 0, end = BO.lite ? n * THIN : n; j < end; j++) {
      var i = j * MIX % n;
      var lat = Math.asin(1 - 2 * (i + 0.5) / n) / BO.RAD + (hash(i, 1) - 0.5) * 2;
      var lon = (i * 137.50776 + (hash(i, 2) - 0.5) * 2) % 360 - 180;
      if (Math.abs(lat) < 88 && !(clear && BO.nearHome(lat, lon))) fn(lat, lon, i);
    }
  }

  function buildTrees(mat, n) {
    var white = [1, 1, 1], trunk = new THREE.CylinderGeometry(0.1, 0.14, 0.5, 5); trunk.translate(0, 0.2, 0);
    var c1 = new THREE.ConeGeometry(0.62, 1.2, 6); c1.translate(0, 0.95, 0);
    var c2 = new THREE.ConeGeometry(0.44, 1.0, 6); c2.translate(0, 1.5, 0);
    var pine = BO.mergeGeos([{ geo: trunk, color: [0.5, 0.36, 0.3] }, { geo: c1, color: white }, { geo: c2, color: white }]);
    var ball = new THREE.IcosahedronGeometry(0.62, 0); ball.translate(0, 0.95, 0);
    var round = BO.mergeGeos([{ geo: trunk, color: [0.5, 0.36, 0.3] }, { geo: ball, color: white }]);
    var pines = [], rounds = [];
    var cool = ['#5f8f6b', '#6f9d6c', '#4f8268', '#7fa86a'], warm = ['#7fae5a', '#6a9f55', '#d9a951', '#cf7f5c', '#8fb65f'], lush = ['#4f9a5a', '#5aa860', '#3f8a58', '#78b357'];
    eachSpot(n, function (lat, lon, i) {
      var type = BO.map.ground(lat, lon), coast = BO.map.coast(lat, lon), r = hash(i, 5);
      var chance = [0.62, 0.95, 0.02, 0.24, 0.8, 0][type];
      if (coast < 0.45 || r > chance || BO.map.mountain(lat, lon) || Math.abs(lat) > 70) return;
      var size = 0.6 + hash(i, 6) * 0.45, tints = type === 1 ? lush : type === 4 ? cool : warm;
      var spot = [lat, lon, landHeight(lat, lon) - 0.06, size, size * (0.85 + hash(i, 8) * 0.4), tints[Math.floor(hash(i, 9) * tints.length)], r * 40];
      (type === 4 || (type === 0 && hash(i, 10) < 0.35) ? pines : rounds).push(spot);
    }, true);
    return [scatter(pine, mat, pines), scatter(round, mat, rounds)];
  }

  function buildMountains(mat, n) {
    var peak = new THREE.ConeGeometry(1, 1.5, 5), cap = new THREE.ConeGeometry(0.43, 0.64, 5);
    peak.translate(0, 0.72, 0); cap.translate(0, 1.18, 0);
    var geo = BO.mergeGeos([{ geo: peak, color: [0.62, 0.54, 0.55] }, { geo: cap, color: [1, 0.97, 0.96] }]);
    var hill = new THREE.IcosahedronGeometry(1, 1); hill.scale(1, 0.55, 1);
    var hillGeo = BO.mergeGeos([{ geo: hill, color: [1, 1, 1] }]), peaks = [], hills = [];
    eachSpot(n, function (lat, lon, i) {
      var c = BO.map.coast(lat, lon), type = BO.map.ground(lat, lon), r = hash(i, 21);
      if (BO.map.mountain(lat, lon) && c > 0.5 && lat > -62) {
        if (r < 0.62) peaks.push([lat, lon, landHeight(lat, lon) - 0.35, 0.8 + hash(i, 22) * 0.7, 0.9 + hash(i, 23) * 0.9, ['#ffffff', '#f3e6e6', '#fff1e2'][i % 3], r * 30]);
      } else if (c > 1.2 && r < 0.09) {
        var tint = PAL[GROUND[type]][i % 3];
        hills.push([lat, lon, landHeight(lat, lon) - 0.2, 0.8 + hash(i, 24) * 0.9, 0.7 + hash(i, 25) * 0.6, new THREE.Color(tint[0], tint[1], tint[2]), r * 90]);
      }
    }, true);
    return [scatter(geo, mat, peaks), scatter(hillGeo, mat, hills)];
  }

  function buildClouds(n) {
    var parts = [[0, 0, 0, 1.0], [1.1, -0.1, 0.3, 0.8], [-1.1, -0.15, -0.2, 0.75], [0.3, 0.3, -0.5, 0.7], [-0.4, 0.2, 0.6, 0.65]];
    var geo = BO.mergeGeos(parts.map(function (q) {
      var g = new THREE.IcosahedronGeometry(1, 1);
      g.scale(q[3] * 1.5, q[3] * 0.55, q[3]); g.translate(q[0] * 1.3, q[1], q[2]);
      return { geo: g, color: [1, 0.98, 0.97] };
    }));
    var spots = [];
    eachSpot(n * 2, function (lat, lon, i) {
      /* Fewer clouds over deserts, more around the equator and the stormy 40s to 60s */
      var a = Math.abs(lat), chance = a < 10 ? 0.7 : a < 33 ? 0.3 : a < 66 ? 0.68 : 0.35;
      if (hash(i, 31) > chance) return;
      var s = 0.8 + hash(i, 32) * 1.25;
      spots.push([lat, lon, 3.1 + hash(i, 33) * 0.9, s, s * 0.62, '#ffffff', (hash(i, 34) - 0.5) * 1.2]);
    });
    return scatter(geo, BO.cozyMaterial({ alpha: 0.86, cloud: true }), spots);
  }

  /* City lights: soft dots that only show in the dark */
  function buildCities(sizeUniform) {
    var pos = [], size = [], v = new THREE.Vector3();
    BO.map.cities.forEach(function (c, i) {
      if (BO.nearHome(c[1], c[0], 0.6)) return;   // their glow would drown Nikhil's stage
      var extra = c[2] > 3 ? c[2] : 1;       // big cities get a small cluster
      for (var k = 0; k < extra; k++) {
        var spread = k ? 0.7 : 0, lat = c[1] + (hash(i, k + 40) - 0.5) * 2 * spread, lon = c[0] + (hash(i, k + 60) - 0.5) * 2 * spread;
        BO.onGlobe(lat, lon, R + Math.max(0.1, landHeight(lat, lon)) + 0.22, v);
        pos.push(v.x, v.y, v.z); size.push(k ? 0.34 : 0.4 + c[2] * 0.075);
      }
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
    var m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { sunDir: { value: sunDir }, scale: sizeUniform },
      vertexShader: [
        'attribute float size; uniform vec3 sunDir; uniform float scale; varying float vA;',
        'void main(){',
        '  vec4 w = modelMatrix * vec4(position, 1.0); vec3 up = normalize(w.xyz);',
        '  vA = 1.0 - smoothstep(-0.12, 0.05, dot(up, sunDir));',
        '  vA *= smoothstep(0.0, 0.12, dot(up, normalize(cameraPosition - w.xyz)));',
        '  vec4 p = viewMatrix * w; gl_Position = projectionMatrix * p;',
        '  gl_PointSize = max(size * 2.6 * scale / -p.z, 2.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying float vA;',
        'void main(){',
        '  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vA <= 0.0) discard;',
        '  float core = smoothstep(0.42, 0.12, d), halo = pow(1.0 - d, 2.0) * 0.5;',
        '  gl_FragColor = vec4(mix(vec3(1.0, 0.60, 0.26), vec3(1.0, 0.88, 0.62), core), (core * 0.85 + halo) * vA);',
        '}'
      ].join('\n')
    });
    var pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2;
    return pts;
  }

  BO.buildGlobe = function (small, pointScale) {
    var globe = new THREE.Group(), mat = BO.cozyMaterial();
    globe.add(new THREE.Mesh(buildSea(BO.lite ? 24 : small ? 32 : 40), mat));
    var land = buildLand(BO.lite ? 46 : small ? 58 : 72), blocks = [], many = [];
    globe.add(new THREE.Mesh(land, mat));
    buildTrees(mat, small ? 11000 : 16000).concat(buildMountains(mat, 9000)).forEach(function (m, k) {
      globe.add(m); if (k < 2) many.push(m);
      /* Where everything stands and how wide it is, for the jeep to steer around */
      var e = m.instanceMatrix.array;
      for (var i = 0; i < e.length; i += 16) blocks.push(e[i + 12], e[i + 13], e[i + 14], Math.hypot(e[i], e[i + 1], e[i + 2]) * (k < 2 ? 0.62 : 1));
    });
    globe.userData.ground = { tris: land.attributes.position.array, blocks: blocks };
    globe.add(buildCities(pointScale));
    var clouds = buildClouds(small ? 170 : 230);
    clouds.renderOrder = 3;
    globe.add(clouds);
    globe.userData.clouds = clouds; many.push(clouds);
    /* Light mode while running: draw fewer of what is already there */
    var builtThin = BO.lite, full = many.map(function (m) { return m.count; });
    globe.userData.thin = function (on) { many.forEach(function (m, i) { m.count = on && !builtThin ? Math.ceil(full[i] * THIN) : full[i]; }); };
    return globe;
  };

  /* Soft light around the edge of the Earth: amber where the sun is setting, rose by day, violet at night */
  BO.buildAir = function () {
    var m = new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { sunDir: { value: sunDir }, ground: { value: R } },
      vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 sunDir; uniform float ground; varying vec3 vPos;',
        'void main(){',
        '  vec3 ray = normalize(vPos - cameraPosition);',
        '  vec3 near = cameraPosition - ray * dot(cameraPosition, ray);',
        '  float gap = (length(near) - ground) / (ground * 0.14);',
        '  float a = pow(clamp(1.0 - gap, 0.0, 1.0), 3.0);',
        '  float h = dot(normalize(near), sunDir);',
        '  vec3 c = mix(vec3(0.34, 0.24, 0.66), vec3(0.96, 0.66, 0.62), smoothstep(-0.2, 0.35, h));',
        '  c = mix(c, vec3(1.0, 0.58, 0.32), exp(-pow(h / 0.2, 2.0)) * 0.75);',
        '  gl_FragColor = vec4(c, a * 0.62);',
        '}'
      ].join('\n')
    });
    var air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.14, 64, 40), m);
    air.renderOrder = 1;
    return air;
  };

  function roundDot() {
    var cv = document.createElement('canvas'); cv.width = cv.height = 32;
    var x = cv.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(cv);
  }

  /* Dusk purple space, warming to amber around the real direction of the sun */
  BO.buildSky = function () {
    var g = new THREE.Group();
    var m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: { sunDir: { value: sunDir } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 sunDir; varying vec3 vDir;',
        'void main(){',
        '  float s = dot(normalize(vDir), sunDir), p = max(s, 0.0);',
        '  vec3 c = mix(vec3(0.085, 0.066, 0.19), vec3(0.25, 0.15, 0.36), smoothstep(-0.7, 0.75, s));',
        '  c += vec3(0.62, 0.30, 0.20) * pow(p, 5.0) * 0.5 + vec3(1.0, 0.66, 0.38) * pow(p, 60.0) * 0.55;',
        '  c = mix(c, vec3(1.0, 0.93, 0.80), smoothstep(0.9991, 0.9995, s));',
        '  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 200.0;',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    });
    var dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), m); dome.renderOrder = -10; dome.frustumCulled = false;
    g.add(dome);
    var dot = roundDot();
    [[900, 1.4, 0.5], [260, 2.2, 0.8], [40, 3.4, 0.95]].forEach(function (s, k) {
      var p = [], c = [], tints = ['#ffffff', '#ffe6c9', '#d9ccff', '#ffd3c2'].map(rgb);
      for (var i = 0, end = BO.lite ? s[0] * 0.5 : s[0]; i < end; i++) {
        var y = hash(i, k + 70) * 2 - 1, a = hash(i, k + 80) * Math.PI * 2, r = Math.sqrt(1 - y * y), t = tints[i % 4];
        p.push(Math.cos(a) * r * 1400, y * 1400, Math.sin(a) * r * 1400); c.push(t[0], t[1], t[2]);
      }
      var sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      sg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      var pts = new THREE.Points(sg, new THREE.PointsMaterial({ map: dot, size: 1.3 * s[1] * Math.min(window.devicePixelRatio || 1, 2), sizeAttenuation: false, vertexColors: true, transparent: true, opacity: s[2], depthWrite: false }));
      pts.renderOrder = -9; pts.frustumCulled = false; g.add(pts);
    });
    return g;
  };
})();
