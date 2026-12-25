/* A little red jeep from BlobDrive that potters about on the land. Pure decoration, not real data, and far bigger than life.
   Everything here is in the globe's own turning frame, so the jeep rides along with the ground. */
window.BO = window.BO || {};
(function () {
  var R = BO.R, SIZE = 0.3, SPEED = 0.42, TURN = 0.75, LOOK = 3.2;      // units, units a second, radians a second, units
  var WR = 0.78, WX = 1.2, WZ = 1.4;                                    // wheels, same proportions as in BlobDrive

  function part(w, h, d, color, x, y, z, rx, glow) {
    var g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx);
    g.translate(x, y, z); return { geo: g, color: BO.rgb(color), glow: glow };
  }
  function buildModel() {
    var BODY = '#d2493d', DARK = '#2b2d38', STEEL = '#4a4d5c', GLASS = '#43607a', p = [
      part(1.7, 0.66, 3.7, BODY, 0, 1.2, -0.2), part(1.46, 0.3, 1.45, BODY, 0, 1.68, 1.5), part(1.7, 0.5, 0.5, BODY, 0, 1.28, 1.95),
      part(1.5, 0.56, 0.1, DARK, 0, 1.3, 2.22), part(1.5, 0.2, 3.9, DARK, 0, 0.84, -0.1),
      part(1.95, 0.24, 0.3, STEEL, 0, 0.96, 2.34), part(1.9, 0.24, 0.3, STEEL, 0, 0.96, -2.16),
      part(1.5, 0.72, 0.06, GLASS, 0, 1.9, 0.74, -0.32), part(1.58, 0.07, 0.09, DARK, 0, 2.24, 0.62, -0.32),
      part(1.66, 0.74, 1.45, BODY, 0, 1.9, -1.05), part(1.68, 0.36, 1.0, GLASS, 0, 2.0, -1.05), part(1.4, 0.36, 0.04, GLASS, 0, 2.0, -1.8),
      part(1.72, 0.08, 1.55, BODY, 0, 2.3, -1.05), part(1.3, 0.1, 0.1, '#eee6cf', 0, 2.45, -0.4, 0, 0.6),
      part(0.34, 0.46, 0.2, '#5f7a4c', 0.45, 2.6, -1.1), part(0.9, 0.36, 0.36, '#6b4f3a', -0.1, 2.52, -1.6)
    ];
    [-1, 1].forEach(function (s) {
      p.push(part(0.4, 0.4, 0.12, '#fff1c4', s * 0.62, 1.5, 2.24, 0, 1), part(0.16, 0.3, 0.08, '#ff6b5e', s * 0.78, 1.35, -2.06, 0, 0.7));
      p.push(part(0.5, 0.55, 0.14, '#4a3f3a', s * 0.4, 1.78, -0.1));
      [-1, 1].forEach(function (z) { p.push(part(0.5, 0.12, 1.6, DARK, s * 1.18, 1.68, z * 1.4)); });
    });
    var spare = new THREE.CylinderGeometry(0.68, 0.68, 0.5, 10); spare.rotateX(Math.PI / 2); spare.translate(0, 1.55, -2.4);
    p.push({ geo: spare, color: BO.rgb(DARK) });

    var tire = new THREE.CylinderGeometry(WR, WR, 0.62, 10), hub = new THREE.CylinderGeometry(0.4, 0.4, 0.68, 6);
    tire.rotateZ(Math.PI / 2); hub.rotateZ(Math.PI / 2);
    var wheel = BO.mergeGeos([{ geo: tire, color: [0.14, 0.14, 0.18] }, { geo: hub, color: [0.78, 0.76, 0.81] }]);

    var car = new THREE.Group(), mat = BO.cozyMaterial(), wheels = [];
    car.add(new THREE.Mesh(BO.mergeGeos(p), mat));
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) {
      var w = new THREE.Mesh(wheel, mat); w.position.set(sx * WX, WR, sz * WZ); w.rotation.order = 'YXZ'; w.userData.front = sz > 0;
      car.add(w); wheels.push(w);
    }); });

    var shade = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ color: '#1a1028', transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    shade.rotation.x = -Math.PI / 2; shade.scale.set(1.8, 3, 1); shade.position.y = 0.12; car.add(shade);

    /* Headlight beams: two soft cones that only show in the dark */
    var cone = new THREE.CylinderGeometry(0.16, 1.5, 7, 12, 1, true); cone.rotateX(-Math.PI / 2 + 0.09); cone.translate(0, 1.2, 5.7);
    var beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { sunDir: { value: BO.sunDir } },
      vertexShader: 'varying float vFar; varying vec3 vUp; void main(){ vFar = clamp((position.z - 2.2) / 7.0, 0.0, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vUp = normalize(w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 sunDir; varying float vFar; varying vec3 vUp; void main(){ float dark = 1.0 - smoothstep(-0.13, 0.05, dot(vUp, sunDir)); gl_FragColor = vec4(1.0, 0.82, 0.5, 0.2 * pow(1.0 - vFar, 1.6) * dark); }'
    });
    [-1, 1].forEach(function (s) { var b = new THREE.Mesh(cone, beamMat); b.position.x = s * 0.62; b.renderOrder = 2; car.add(b); });
    car.scale.setScalar(SIZE);
    return { car: car, wheels: wheels };
  }

  /* ground: { tris: land triangles, blocks: [x, y, z, radius] of every tree, hill and peak } */
  BO.Jeep = function (globe, ground, still) {
    var m = buildModel();
    this.car = m.car; this.wheels = m.wheels; this.globe = globe; this.ground = ground; this.still = still;
    this.p = new THREE.Vector3(0, 1, 0); this.f = new THREE.Vector3(1, 0, 0);
    this.patch = { at: new THREE.Vector3(), tris: [], blocks: [] };
    this.placed = false; this.paused = false;
    this.v = 0; this.want = 0; this.steer = 0; this.whim = 0; this.time = 0; this.thinkAt = 0; this.seekAt = 0; this.unseen = 0; this.stuck = 0; this.back = 0;
    this.car.visible = false; globe.add(this.car);
  };
  var J = BO.Jeep.prototype;
  var q = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3();
  var mat = new THREE.Matrix4(), quat = new THREE.Quaternion();

  function latLon(v) { return [Math.asin(Math.max(-1, Math.min(1, v.y))) / BO.RAD, Math.atan2(-v.z, v.x) / BO.RAD]; }

  /* Keep a short list of the ground triangles and obstacles close by, so each step is cheap */
  J.gather = function (c) {
    var T = this.ground.tris, B = this.ground.blocks, x = c.x * R, y = c.y * R, z = c.z * R, i, dx, dy, dz, P = this.patch;
    P.at.copy(c); P.tris.length = P.blocks.length = 0;
    for (i = 0; i < T.length; i += 9) {
      dx = T[i] - x; dy = T[i + 1] - y; dz = T[i + 2] - z;
      if (dx * dx + dy * dy + dz * dz < 81) P.tris.push(i);
    }
    for (i = 0; i < B.length; i += 4) {
      dx = B[i] - x; dy = B[i + 1] - y; dz = B[i + 2] - z;
      if (dx * dx + dy * dy + dz * dz < 81) P.blocks.push(i);
    }
  };
  /* Distance from the middle of the Earth to the ground along a direction, or 0 where there is no land */
  J.height = function (n) {
    var T = this.ground.tris, L = this.patch.tris, best = 0;
    for (var k = 0; k < L.length; k++) {
      var i = L[k], ax = T[i], ay = T[i + 1], az = T[i + 2];
      var ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az;
      var hx = n.y * vz - n.z * vy, hy = n.z * vx - n.x * vz, hz = n.x * vy - n.y * vx, det = ux * hx + uy * hy + uz * hz;
      if (Math.abs(det) < 1e-9) continue;
      var u = -(ax * hx + ay * hy + az * hz) / det; if (u < -1e-6 || u > 1.000001) continue;
      var qx = -(ay * uz - az * uy), qy = -(az * ux - ax * uz), qz = -(ax * uy - ay * ux);
      var v = (n.x * qx + n.y * qy + n.z * qz) / det; if (v < -1e-6 || u + v > 1.000001) continue;
      var t = (vx * qx + vy * qy + vz * qz) / det;
      if (t > best) best = t;
    }
    return best;
  };
  /* Open, fairly flat land with nothing standing on it? */
  J.free = function (n) {
    var ll = latLon(n), B = this.ground.blocks, L = this.patch.blocks;
    if (BO.map.coast(ll[0], ll[1]) < 0.75 || BO.map.mountain(ll[0], ll[1])) return false;
    for (var k = 0; k < L.length; k++) {
      var i = L[k], dx = B[i] - n.x * R, dy = B[i + 1] - n.y * R, dz = B[i + 2] - n.z * R, out = dx * n.x + dy * n.y + dz * n.z;
      var room = B[i + 3] + 0.75;
      if (dx * dx + dy * dy + dz * dz - out * out < room * room) return false;
    }
    var h = this.height(n);
    return h > R + 0.12 && h < R + 1.1;
  };
  /* How far it could drive if it turned by this angle */
  J.clear = function (angle) {
    side.crossVectors(this.f, this.p);
    d.copy(this.f).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
    if (!this.free(q.copy(this.p).addScaledVector(d, 0.06 / R).normalize())) return 0;
    for (var s = 0.4; s <= LOOK; s += 0.4) if (!this.free(q.copy(this.p).addScaledVector(d, s / R).normalize())) return s - 0.4;
    return LOOK;
  };
  var ANGLES = [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, 3.1];
  J.think = function () {
    if (Math.random() < 0.03) this.whim = (Math.random() - 0.5) * 1.1;          // a change of mind now and then
    var best = 0, score = -1e9;
    for (var i = 0; i < ANGLES.length; i++) {
      var g = ANGLES[i], c = this.clear(g), s = c * 1.2 - Math.abs(g - this.whim) * 0.8 - Math.abs(g - this.want) * 0.25;
      if (s > score) { score = s; best = g; }
    }
    this.want = Math.abs(best) < 0.01 ? this.whim * 0.25 : best;
    this.ahead = this.clear(0);
  };

  J.put = function (n) {
    this.gather(n);
    if (!this.free(n)) return false;
    var open = 0, east = a.set(-n.z, 0, n.x).normalize().clone(), north = new THREE.Vector3().crossVectors(east, n);
    for (var i = 0; i < 8; i++) {
      var g = i / 8 * Math.PI * 2;
      if (this.free(q.copy(n).addScaledVector(east, Math.cos(g) * 1.6 / R).addScaledVector(north, Math.sin(g) * 1.6 / R).normalize())) open++;
    }
    if (open < 5) return false;
    this.p.copy(n);
    var h = Math.random() * Math.PI * 2;
    this.f.copy(east).multiplyScalar(Math.cos(h)).addScaledVector(north, Math.sin(h)).normalize();
    this.placed = true; this.v = this.stuck = this.back = 0; this.want = this.steer = this.whim = 0; this.unseen = 0; this.thinkAt = 0;
    this.settle(1);
    return true;
  };

  /* Sit on the ground: height and tilt come from the four wheels */
  J.settle = function (k) {
    side.crossVectors(this.f, this.p);
    var h = [], self = this;
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (w) {
      q.copy(self.p).addScaledVector(side, w[0] * WX * SIZE / R).addScaledVector(self.f, w[1] * WZ * SIZE / R).normalize();
      h.push(self.height(q) || R);
    });
    var tall = Math.max((h[0] + h[1] + h[2] + h[3]) / 4, this.height(this.p) - 0.1);
    a.copy(this.f).multiplyScalar(2 * WZ * SIZE).addScaledVector(this.p, (h[0] + h[1] - h[2] - h[3]) / 2).normalize();      // forward along the slope
    b.copy(side).multiplyScalar(2 * WX * SIZE).addScaledVector(this.p, (h[1] + h[3] - h[0] - h[2]) / 2).normalize();         // to its right
    up.crossVectors(b, a).normalize(); b.crossVectors(up, a);
    quat.setFromRotationMatrix(mat.makeBasis(b, up, a));
    this.car.quaternion.slerp(quat, k);
    this.tall = k === 1 || !this.tall ? tall : this.tall + (tall - this.tall) * k;
    this.car.position.copy(this.p).multiplyScalar(this.tall);
  };

  J.drive = function (dt) {
    this.time += dt;
    if (this.patch.at.distanceTo(this.p) * R > 3) this.gather(this.p.clone());
    if (this.time > this.thinkAt) { this.thinkAt = this.time + 0.15; this.think(); }
    var go = this.paused ? 0 : SPEED * Math.max(0.12, Math.min(1, this.ahead / 1.8)) * (Math.abs(this.want) > 1 ? 0.6 : 1);
    /* Boxed in? Back up for a moment, still turning, like anyone would */
    if (this.back > 0) { this.back -= dt; if (go) go = -0.16; }
    this.v += (go - this.v) * (1 - Math.exp(-2.5 * dt));
    if (this.paused && Math.abs(this.v) < 0.004) { this.v = 0; return; }
    var turn = Math.max(-TURN, Math.min(TURN, this.want * 1.6)) * Math.min(1, Math.abs(this.v) / 0.05), by = turn * dt;
    side.crossVectors(this.f, this.p);
    this.f.multiplyScalar(Math.cos(by)).addScaledVector(side, Math.sin(by));
    this.want -= by;
    q.copy(this.p).addScaledVector(this.f, this.v * dt / R).normalize();
    if (this.free(q)) { this.p.copy(q); this.stuck = Math.max(0, this.stuck - dt * 2); }
    else {
      this.stuck += dt; this.ahead = 0;
      if (this.back > 0) this.back = 0;
      if (this.stuck > 1.2) { this.stuck = 0; this.back = 2.5; this.whim = -this.whim; }
    }
    this.f.addScaledVector(this.p, -this.f.dot(this.p)).normalize();
    this.steer += (Math.max(-0.5, Math.min(0.5, turn)) - this.steer) * (1 - Math.exp(-5 * dt));
    for (var i = 0; i < 4; i++) {
      var w = this.wheels[i];
      w.rotation.x += this.v * dt / (WR * SIZE); w.rotation.y = w.userData.front ? this.steer : 0;
    }
    this.settle(1 - Math.exp(-9 * dt));
  };

  /* inView(point in the globe's frame) tells whether the visitor could see it. path(minutes) gives the direction below the followed satellite.
     The jeep only ever changes continent when neither the old place nor the new one can be seen. */
  J.update = function (dt, inView, path) {
    var seen = this.placed && inView(this.car.position);
    this.unseen = seen ? 0 : this.unseen + dt;
    this.seekAt -= dt;
    if (!seen && !this.paused && this.seekAt <= 0 && (!this.placed || this.unseen > 15)) {
      this.seekAt = 3;
      var soon = false, i, m;
      if (this.placed) for (m = 0; m <= 14; m += 2) if (path(m).angleTo(this.p) < 0.2) soon = true;
      if (!soon) {
        for (i = 0; i < 60; i++) {
          a.copy(path(this.placed ? 4 + Math.random() * 14 : Math.random() * (1 + i / 4)));
          a.x += (Math.random() - 0.5) * 0.3; a.y += (Math.random() - 0.5) * 0.3; a.z += (Math.random() - 0.5) * 0.3;
          var n = a.clone().normalize(), ll = latLon(n);
          if (BO.map.coast(ll[0], ll[1]) < 1.2 || BO.map.mountain(ll[0], ll[1])) continue;
          if (this.placed && inView(b.copy(n).multiplyScalar(R + 0.5))) continue;
          if (this.put(n)) break;
          if (this.placed) this.gather(this.p.clone());
          if (i > 30) break;
        }
      }
    }
    this.car.visible = this.placed;
    if (this.placed && !this.still) this.drive(dt);
    return seen;
  };
})();
