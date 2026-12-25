/* A calm camera that rides along with one object. Drag or arrow keys look around, wheel or pinch zooms,
   and after a while with no input it drifts back to its resting view. */
window.BO = window.BO || {};
(function () {
  var IDLE_BACK = 25;               // seconds before easing back
  var NEAR = 9, FAR = 720;
  var BAR = 68;                     // bottom bar height in pixels, with a little air
  BO.VIEWS = [
    { id: 'follow', name: 'Follow' }, { id: 'close', name: 'Close-up' },
    { id: 'down', name: 'Look down' }, { id: 'earth', name: 'Whole Earth' }
  ];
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
  P.moving = function () { return this.fly || this.time - this.last < 3 || Math.abs(this.dist - this.toDist) > 0.05 || Math.abs(this.yaw - this.toYaw) > 0.002; };
  P.turn = function (dx, dy) {
    this.toYaw -= dx * 0.0052;
    this.toPitch = Math.max(-1.3, Math.min(1.5, this.toPitch + dy * 0.0045));
    this.touched();
  };
  P.zoom = function (k) { this.toDist = Math.max(this.guest ? 5 : NEAR, Math.min(FAR, this.toDist * k)); this.touched(); };
  P.reset = function () { this.last = -1e9; };

  /* Glide from the current view to wherever the camera should be next */
  P.glide = function () {
    this.last = -1e9;
    if (this.reduce || !this.pos.lengthSq()) { this.snap(); return; }
    this.fly = { t: 0, pos: this.pos.clone(), target: this.target.clone(), up: this.up.clone() };
    this.snap();
  };

  P.listen = function (el) {
    var self = this, pinch = 0, tap = null;
    function list() { return Object.keys(self.pointers).map(function (k) { return self.pointers[k]; }); }
    function gap() { var p = list(); return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      self.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      tap = list().length === 1 ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null;
      if (list().length === 2) pinch = gap();
      el.classList.add('dragging'); self.touched();
    });
    el.addEventListener('pointermove', function (e) {
      var p = self.pointers[e.pointerId]; if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y, n = list().length;
      p.x = e.clientX; p.y = e.clientY;
      if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) > (e.pointerType === 'mouse' ? 5 : 10)) tap = null;
      if (n === 1) self.turn(dx, dy);
      else if (n === 2) { var g = gap(); if (pinch > 0 && g > 0) self.zoom(pinch / g); pinch = g; }
    });
    function end(e) { delete self.pointers[e.pointerId]; if (!list().length) el.classList.remove('dragging'); }
    /* A short press that did not move is a tap, not a drag */
    el.addEventListener('pointerup', function (e) {
      if (tap && self.pointers[e.pointerId] && e.timeStamp - tap.at < 600 && self.onTap) self.onTap(tap.x, tap.y, e.pointerType !== 'mouse');
      tap = null;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { el.addEventListener(n, end); });
    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      var d = e.deltaY * (e.deltaMode === 1 ? 18 : 1);
      self.zoom(Math.exp(Math.max(-90, Math.min(90, d)) * (e.ctrlKey ? 0.009 : 0.0016)));
    }, { passive: false });
  };

  var U = new THREE.Vector3(), F = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3();
  P.update = function (dt, obj, vel) {
    this.time += dt;
    if (Object.keys(this.pointers).length) this.touched();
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
    this.cam.position.copy(this.pos); this.cam.up.copy(this.up); this.cam.lookAt(this.target);
  };
})();
