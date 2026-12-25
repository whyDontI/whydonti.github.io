/* A calm camera that rides along with one object. Drag or arrow keys look around, wheel or pinch zooms,
   and after a while with no input it drifts back to its resting view.
   From further out the same gestures take hold of the Earth itself: it turns under the finger like a real globe,
   zooms in on the ground, and stays where it was left (see "Roaming"). */
window.BO = window.BO || {};
(function () {
  var IDLE_BACK = 25;               // seconds before easing back
  var ROAM_BACK = 120;              // the same after roaming over the globe
  var NEAR = 9, FAR = 720, LOW = 8, HOLD = 110;     // closest and furthest, closest to the ground, and how far out a drag takes hold of the Earth
  var BAR = 68;                     // bottom bar height in pixels, with a little air
  BO.VIEWS = [
    { id: 'follow', name: 'Follow' }, { id: 'close', name: 'Close-up' },
    { id: 'down', name: 'Look down' }, { id: 'earth', name: 'Whole Earth' }
  ];
  var LAT = 86;                     // stop just short of the poles, where north has no direction
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function step(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  BO.CameraRig = function (camera, el, reduceMotion) {
    this.cam = camera; this.el = el; this.reduce = reduceMotion;
    this.yaw = this.toYaw = 0.5; this.pitch = this.toPitch = 0.8; this.dist = this.toDist = 40;
    this.view = 'earth'; this.onTap = null;
    this.guest = null;              // { yaw } while visiting something on the ground instead of a satellite
    this.away = false;              // still on the welcome screen: wait a little further out, so Start can glide in
    this.last = -1e9; this.time = 0; this.fly = null; this.pointers = {};
    this.pos = new THREE.Vector3(); this.target = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.roam = null;               // { lat, lon, dist } and where they are heading, while the visitor turns the globe
    this.other = null;              // whoever steers the camera on another world
    this.spin = 0;                  // how far the Earth has turned, set by whoever draws
    this.listen(el);
  };
  var P = BO.CameraRig.prototype;

  P.rest = function () {
    if (this.guest) return { yaw: this.guest.yaw, pitch: 0.5, dist: this.cam.aspect < 0.8 ? 10 : 6.3 };
    var tall = this.cam.aspect < 0.8, view = this.wide ? 'earth' : this.view;
    if (view === 'earth') {
      /* Far enough back for the whole globe to fit the narrower side of the screen */
      var half = Math.atan(Math.tan(this.cam.fov * BO.RAD / 2) * Math.min(1, this.cam.aspect));
      /* On a wide, short screen, also clear the bar along the bottom edge */
      var mid = this.el.clientHeight / 2, room = this.cam.aspect > 1 && mid > BAR * 2 ? Math.max(1.16, mid / (mid - BAR)) : 1.16;
      var dist = Math.min(FAR, BO.R * room / Math.sin(half));
      return this.away ? { yaw: -0.25, pitch: 0.55, dist: dist * 1.4 } : { yaw: 0.55, pitch: 0.75, dist: dist };
    }
    if (view === 'close') return { yaw: 0.42, pitch: 0.3, dist: tall ? 21 : 13 };
    if (view === 'down') return { yaw: 0, pitch: 1.5, dist: tall ? 40 : 30 };
    return { yaw: 0.55, pitch: tall ? 0.92 : 0.8, dist: tall ? 38 : 27 };
  };
  P.snap = function () {
    var r = this.rest(); this.yaw = this.toYaw = r.yaw; this.pitch = this.toPitch = r.pitch; this.dist = this.toDist = r.dist;
  };
  P.touched = function () { this.last = this.time; };
  P.moving = function () { return this.fly || this.other && this.other.moving() || this.roam && (this.roam.vx || this.roam.vy || Math.abs(this.roam.dist - this.roam.toDist) > 0.05) || this.time - this.last < 3 || Math.abs(this.dist - this.toDist) > 0.05 || Math.abs(this.yaw - this.toYaw) > 0.002; };
  P.turn = function (dx, dy) {
    if (this.other) { this.other.push(dx, dy); this.touched(); return; }
    if (this.wantsRoam()) { this.startRoam(); this.push(dx, dy); this.touched(); return; }
    this.toYaw -= dx * 0.0052;
    this.toPitch = Math.max(-1.3, Math.min(1.5, this.toPitch + dy * 0.0045));
    this.touched();
  };
  /* k below 1 goes closer. x and y: where on the screen, in pixels from the middle, so that spot stays put */
  P.zoom = function (k, x, y) {
    if (this.other) { this.other.zoom(k); this.touched(); return; }
    if (this.wantsRoam() || this.guest && k > 1 && this.toDist * k > 14) {
      this.startRoam();
      var r = this.roam, to = Math.max(LOW, Math.min(this.far(), r.toDist * k)), real = to / r.toDist;
      if (x || y) this.push(-x * (1 - real), -y * (1 - real));
      r.toDist = to; this.touched(); return;
    }
    this.toDist = Math.max(this.guest ? 5 : NEAR, Math.min(FAR, this.toDist * k)); this.touched(); };
  P.reset = function () { if (this.roam || this.other) this.glide(); else this.last = -1e9; };

  /* ---- Roaming ---- */
  P.wantsRoam = function () { return !!this.roam || !this.guest && !this.away && (this.view === 'earth' || this.toDist > HOLD); };
  /* Far enough back to see the whole Earth with some space around it */
  P.far = function () { return Math.min(FAR, BO.R * 1.6 / Math.sin(Math.atan(Math.tan(this.cam.fov * BO.RAD / 2) * Math.min(1, this.cam.aspect)))); };
  /* Take over from wherever the camera is now, holding the ground in the middle of the screen */
  P.startRoam = function () {
    if (this.roam) return;
    var ray = this.target.clone().sub(this.pos).normalize(), b = ray.dot(this.pos), q = b * b - this.pos.lengthSq() + BO.R * BO.R;
    var hit = q > 0 && b < 0 ? ray.multiplyScalar(-b - Math.sqrt(q)).add(this.pos) : this.pos.clone().setLength(BO.R);
    var d = Math.max(LOW, hit.distanceTo(this.pos)), lat = Math.asin(hit.y / BO.R) / BO.RAD, lon = (Math.atan2(-hit.z, hit.x) - this.spin) / BO.RAD;
    lat = Math.max(-LAT, Math.min(LAT, lat));
    this.roam = { lat: lat, lon: lon, toLat: lat, toLon: lon, dist: d, toDist: d, vx: 0, vy: 0 };
    this.guest = null; this.fly = null;
    this.mix = this.reduce ? null : { t: 0, pos: this.pos.clone(), target: this.target.clone(), up: this.up.clone() };
    if (this.onRoam) this.onRoam(true);
  };
  P.stopRoam = function () { if (!this.roam) return; this.roam = this.mix = null; if (this.onRoam) this.onRoam(false); };
  /* From straight down when far away to a view across the land when close */
  function tilt(d) { return 0.62 + (Math.PI / 2 - 0.62) * step(12, 120, d); }
  /* Move the ground by this many pixels, so it stays under the finger */
  P.push = function (dx, dy) {
    var r = this.roam, k = 2 * r.toDist * Math.tan(this.cam.fov * BO.RAD / 2) / this.el.clientHeight / BO.R / BO.RAD;
    r.toLat = Math.max(-LAT, Math.min(LAT, r.toLat + dy * k / Math.sin(tilt(r.toDist))));
    r.toLon -= dx * k / Math.max(0.3, Math.cos(r.toLat * BO.RAD));
  };
  P.roamStep = function (dt) {
    var r = this.roam, held = Object.keys(this.pointers).length;
    if (held || this.reduce) r.vx = r.vy = 0;
    else if (r.vx || r.vy) {                       // let go while moving: roll on a little
      this.push(r.vx * dt, r.vy * dt);
      var slow = Math.exp(-3 * dt); r.vx *= slow; r.vy *= slow;
      if (Math.hypot(r.vx, r.vy) < 6) r.vx = r.vy = 0;
    }
    var q = this.reduce ? 1 : 1 - Math.exp(-22 * dt);
    r.lat += (r.toLat - r.lat) * q; r.lon += (r.toLon - r.lon) * q; r.dist += (r.toDist - r.dist) * (this.reduce ? 1 : 1 - Math.exp(-10 * dt));
    var p = tilt(r.dist);
    BO.onGlobe(r.lat, r.lon + this.spin / BO.RAD, 1, U);
    S.set(U.z, 0, -U.x).normalize(); F.crossVectors(U, S);                       // east and north
    this.target.copy(U).multiplyScalar(BO.R + 0.9 * (1 - step(12, 120, r.dist)));
    this.pos.copy(this.target).addScaledVector(U, Math.sin(p) * r.dist).addScaledVector(F, -Math.cos(p) * r.dist);
    this.up.copy(F).multiplyScalar(Math.sin(p)).addScaledVector(U, Math.cos(p));
    if (this.mix) {
      var m = this.mix; m.t += dt / 0.7;
      var e = ease(Math.min(1, m.t));
      var far = m.pos.length() * (1 - e) + this.pos.length() * e;
      this.pos.copy(m.pos.clone().lerp(this.pos, e)).setLength(far);
      this.target.copy(m.target.clone().lerp(this.target, e)); this.up.copy(m.up.clone().lerp(this.up, e)).normalize();
      if (m.t >= 1) this.mix = null;
    }
  };

  /* Fly to another world. Its guide has step(dt), push(dx, dy), zoom(k), moving(), left(), vx and vy, and steers from now on */
  P.travel = function (guide) {
    this.stopRoam(); this.guest = null; this.other = guide; this.touched();
    this.fly = this.reduce ? null : { t: 0, pos: this.pos.clone(), target: this.target.clone(), up: this.up.clone() };
    if (this.onRoam) this.onRoam(true);
  };
  /* Glide from the current view to wherever the camera should be next */
  P.glide = function () {
    this.last = -1e9; this.stopRoam();
    if (this.other) { var o = this.other; this.other = null; o.left(); if (this.onRoam) this.onRoam(false); }
    if (this.reduce || !this.pos.lengthSq()) { this.snap(); return; }
    this.fly = { t: 0, pos: this.pos.clone(), target: this.target.clone(), up: this.up.clone() };
    this.snap();
  };

  P.listen = function (el) {
    var self = this, pinch = 0, tap = null, midX = 0, midY = 0;
    function middle() { var p = list(); return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }; }
    function fromMiddle(x, y) { var b = el.getBoundingClientRect(); return [x - b.left - b.width / 2, y - b.top - b.height / 2]; }
    function list() { return Object.keys(self.pointers).map(function (k) { return self.pointers[k]; }); }
    function gap() { var p = list(); return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      self.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      tap = list().length === 1 ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null;
      if (list().length === 2) { pinch = gap(); var m = middle(); midX = m.x; midY = m.y; }
      el.classList.add('dragging'); self.touched();
    });
    el.addEventListener('pointermove', function (e) {
      var p = self.pointers[e.pointerId]; if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y, n = list().length;
      p.x = e.clientX; p.y = e.clientY;
      if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) > (e.pointerType === 'mouse' ? 5 : 10)) tap = null;
      if (n === 1) {
        /* Before it is clearly a drag, hold still, so a tap does not nudge the Earth */
        if (tap) { p.dx = (p.dx || 0) + dx; p.dy = (p.dy || 0) + dy; return; }
        if (p.dx || p.dy) { dx += p.dx; dy += p.dy; p.dx = p.dy = 0; }
        self.turn(dx, dy);
        var gone = Math.max(4, e.timeStamp - (p.at || e.timeStamp - 16)) / 1000, w = Math.min(1, gone / 0.05);
        p.vx = (p.vx || 0) * (1 - w) + dx / gone * w; p.vy = (p.vy || 0) * (1 - w) + dy / gone * w; p.at = e.timeStamp;
      } else if (n === 2) {
        var g = gap(), m = middle(), o = fromMiddle(m.x, m.y);
        if (pinch > 0 && g > 0) self.zoom(pinch / g, o[0], o[1]);
        if (self.roam || self.other) self.turn(m.x - midX, m.y - midY);
        pinch = g; midX = m.x; midY = m.y;
      }
    });
    function end(e) {
      var p = self.pointers[e.pointerId];
      delete self.pointers[e.pointerId];
      if (list().length) return;
      el.classList.remove('dragging');
      var held = self.other || self.roam;
      if (p && held && e.type === 'pointerup' && e.timeStamp - p.at < 70) {
        held.vx = Math.max(-2500, Math.min(2500, p.vx)); held.vy = Math.max(-2500, Math.min(2500, p.vy));
      }
    }
    /* A short press that did not move is a tap, not a drag */
    el.addEventListener('pointerup', function (e) {
      if (tap && self.pointers[e.pointerId] && e.timeStamp - tap.at < 600 && self.onTap) self.onTap(tap.x, tap.y, e.pointerType !== 'mouse');
      tap = null;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { el.addEventListener(n, end); });
    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      var d = e.deltaY * (e.deltaMode === 1 ? 18 : 1);
      self.zoom(Math.exp(Math.max(-90, Math.min(90, d)) * (e.ctrlKey ? 0.009 : 0.0016)), fromMiddle(e.clientX, e.clientY)[0], fromMiddle(e.clientX, e.clientY)[1]);
    }, { passive: false });
  };

  var U = new THREE.Vector3(), F = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3();
  P.update = function (dt, obj, vel) {
    this.time += dt;
    if (Object.keys(this.pointers).length) this.touched();
    if (this.other) this.other.step(dt);
    if (this.other) { this.flight(dt); this.place(); return; }
    if (this.roam) {
      if (this.time - this.last > ROAM_BACK) this.glide();
      else { this.roamStep(dt); this.place(); return; }
    }
    var idle = this.time - this.last > IDLE_BACK, r = this.rest();
    if (idle) {
      var k = this.reduce ? 1 : 1 - Math.exp(-0.5 * dt);
      this.toYaw = r.yaw + Math.atan2(Math.sin(this.toYaw - r.yaw), Math.cos(this.toYaw - r.yaw)) * (1 - k);
      this.toPitch += (r.pitch - this.toPitch) * k; this.toDist += (r.dist - this.toDist) * k;
    }
    var q = 1 - Math.exp(-(this.reduce ? 40 : 7) * dt);
    this.yaw += (this.toYaw - this.yaw) * q; this.pitch += (this.toPitch - this.pitch) * q; this.dist += (this.toDist - this.dist) * q;
    var sway = this.reduce ? 0 : Math.sin(this.time * 0.045) * (this.view === 'down' ? 0.05 : 0.16), yaw = this.yaw + sway, cp = Math.cos(this.pitch);

    /* The object's own frame: up from the Earth, forward along its path */
    U.copy(obj).normalize();
    F.copy(vel).addScaledVector(U, -vel.dot(U)).normalize();
    S.crossVectors(F, U);
    D.set(0, 0, 0).addScaledVector(F, -Math.cos(yaw) * cp).addScaledVector(S, Math.sin(yaw) * cp).addScaledVector(U, Math.sin(this.pitch));

    /* Close in we look at the object, far out at the whole Earth */
    this.target.copy(obj).multiplyScalar(1 - step(60, 300, this.dist));
    this.pos.copy(this.target).addScaledVector(D, this.dist);
    this.up.copy(U);
    var floor = BO.R + (this.guest ? 2.6 : 5), len = this.pos.length();
    if (len < floor) this.pos.multiplyScalar(floor / len);
    this.flight(dt); this.place();
  };
  P.flight = function (dt) {
    if (this.fly) {
      var f = this.fly; f.t += dt / 4;
      var e = ease(Math.min(1, f.t)), a = f.pos.length(), b = this.pos.length();
      var from = f.pos.clone().normalize(), to = this.pos.clone().normalize(), ang = from.angleTo(to), axis = from.clone().cross(to);
      if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0).cross(from);
      this.pos.copy(from).applyAxisAngle(axis.normalize(), ang * e).multiplyScalar(a + (b - a) * e + Math.sin(e * Math.PI) * ang * 45);
      this.target.copy(f.target.clone().lerp(this.target, e));
      this.up.copy(f.up.clone().lerp(this.up, e));
      if (this.up.lengthSq() < 1e-4) this.up.set(0, 1, 0);
      this.up.normalize();
      if (f.t >= 1) this.fly = null;
    }
  };
  P.place = function () { this.cam.position.copy(this.pos); this.cam.up.copy(this.up); this.cam.lookAt(this.target); };
})();
