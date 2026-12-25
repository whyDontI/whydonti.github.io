/* Puts everything together and runs the clock */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function fail(text) { $('introText').textContent = text; $('go').hidden = $('goQuiet').hidden = true; }
  if (!window.THREE || !window.satellite || !window.BO || !BO.buildUi) return fail('Part of the page could not load. Check your connection and reload.');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = Math.min(window.innerWidth, window.innerHeight) < 700;

  /* ---- Remembered choices ---- */
  var state = { live: true, follow: 'iss', view: 'earth', viewPicked: false, spot: null, shown: {}, fun: true, funTold: false, info: false, pinned: false, lite: 'auto', slow: false };
  BO.TRACKS.forEach(function (t) { state.shown[t.id] = !t.extra; });
  try {
    var kept = JSON.parse(localStorage.getItem('bo-settings')) || {};
    if (BO.TRACKS.some(function (t) { return t.id === kept.follow; })) state.follow = kept.follow;
    BO.TRACKS.forEach(function (t) { if (kept.shown && typeof kept.shown[t.id] === 'boolean') state.shown[t.id] = kept.shown[t.id]; });
    state.shown[state.follow] = true;
    state.fun = kept.fun !== false; state.funTold = kept.funTold === true;
    state.info = kept.info === true; state.pinned = kept.pinned === true;
    /* Older saves hold a view nobody chose, so only trust one picked with the camera button */
    if (kept.viewPicked === true && BO.VIEWS.some(function (v) { return v.id === kept.view; })) { state.view = kept.view; state.viewPicked = true; }
    if (kept.lite === 'on' || kept.lite === 'off') state.lite = kept.lite;
    state.slow = kept.slow === true;
    if (kept.volume >= 0 && kept.volume <= 1) BO.music.volume = kept.volume;
  } catch (err) {}
  function save() {
    try { localStorage.setItem('bo-settings', JSON.stringify({ follow: state.follow, view: state.view, viewPicked: state.viewPicked, shown: state.shown, fun: state.fun, funTold: state.funTold, info: state.info, pinned: state.pinned, lite: state.lite, slow: state.slow, volume: BO.music.volume })); } catch (err) {}
  }

  /* ---- Scene ---- */
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: !BO.lite, powerPreference: 'low-power' }); }
  catch (err) { return fail('This browser cannot draw 3D right now. Try another browser, or turn on hardware acceleration.'); }
  function sharpness() { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, BO.lite ? 1.25 : small ? 2 : 1.5)); }
  sharpness();
  var holder = $('scene'); holder.appendChild(renderer.domElement);
  var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.5, 3200), pointScale = { value: 1 };
  var globe = BO.buildGlobe(small, pointScale), sky = BO.buildSky();
  scene.add(sky, globe, BO.buildAir());
  var rig = new BO.CameraRig(camera, holder, reduceMotion);

  BO.loadTracks();
  BO.TRACKS.forEach(function (t) {
    t.model = BO.buildModel(t.id); t.line = new BO.OrbitLine(t.color, 240); t.lineAt = NaN;
    scene.add(t.model, t.line.mesh);
  });
  var spot = BO.buildSpot('#ffe2ae'); scene.add(spot);
  var pin = BO.buildPin(); globe.add(pin);
  var jeep = BO.jeep = new BO.Jeep(globe, globe.userData.ground, reduceMotion);
  var maker = BO.maker = new BO.Maker(globe, jeep, reduceMotion), visiting = false, talking = false, alone = 0;
  rig.view = state.view; rig.away = !reduceMotion;

  function resize() {
    var w = holder.clientWidth || window.innerWidth, h = holder.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    if (room.x || room.y) camera.setViewOffset(w, h, -room.x, room.y, w, h); else camera.updateProjectionMatrix();
    pointScale.value = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * BO.RAD / 2));
    dirty = true;
  }
  /* When a card covers part of the screen, slide the picture into the part that is left (pixels right and up) */
  var room = { x: 0, y: 0, toX: 0, toY: 0 };
  function slide(dt) {
    if (room.x === room.toX && room.y === room.toY) return;
    var k = reduceMotion ? 1 : 1 - Math.exp(-dt * 5);
    room.x += (room.toX - room.x) * k; room.y += (room.toY - room.y) * k;
    if (Math.abs(room.x - room.toX) + Math.abs(room.y - room.toY) < 0.5) { room.x = room.toX; room.y = room.toY; }
    var w = holder.clientWidth, h = holder.clientHeight;
    if (room.x || room.y) camera.setViewOffset(w, h, -room.x, room.y, w, h); else camera.clearViewOffset();
    dirty = true;
  }

  /* ---- Time ---- */
  var picked = 0, pickedAt = 0, dirty = true, started = false;
  function now() { return state.live ? Date.now() : picked + (performance.now() - pickedAt); }
  function track() { return BO.TRACKS.filter(function (t) { return t.id === state.follow; })[0]; }
  function jumped() {
    visiting = false; rig.guest = null;
    BO.TRACKS.forEach(function (t) { t.lineAt = NaN; });
    var t = track();
    rig.wide = t.source.locate(t, now()).state === 'before-launch';
    rig.glide(); showBack(); refreshText(); dirty = true;
    jeep.unseen = 99; jeep.seekAt = 0;
  }

  var app = {
    state: state, now: now, track: track, save: save,
    setDate: function (ms) { if (!isFinite(ms) || ms === null) return; state.live = false; picked = ms; pickedAt = performance.now(); jumped(); },
    goLive: function () { if (state.live) return; state.live = true; jumped(); },
    follow: function (id) {
      if (state.follow === id) { if (visiting) leaveMaker(); else rig.reset(); return; }
      state.follow = id; state.shown[id] = true; save(); jumped(); refresh();
    },
    show: function (id, on) {
      state.shown[id] = on;
      if (!on && state.follow === id) {
        var next = BO.TRACKS.filter(function (t) { return state.shown[t.id]; })[0];
        if (next) { state.follow = next.id; jumped(); } else state.shown[id] = true;   // always keep one
      }
      save(); dirty = true;
      if (on) refresh();
    },
    setView: function (id) { visiting = false; rig.guest = null; state.view = rig.view = id; state.viewPicked = true; save(); rig.glide(); showBack(); dirty = true; },
    /* why: 'on' or 'off' by hand, 'slow' when the page measured itself */
    setLite: function (why) {
      if (why === 'slow') state.slow = true; else state.lite = why;
      if (why === 'off') state.slow = false;
      BO.lite = why !== 'off';
      sharpness(); globe.userData.thin(BO.lite); resize(); save();
      if (started) layers.settle();
    },
    setSpot: function (s) { state.spot = s; BO.placePin(pin, s); dirty = true; },
    refreshText: function () { refreshText(); },
    /* The globe turns to Bengaluru, and the camera stays there until the visitor is done */
    visitMaker: function () { visiting = true; alone = 0; rig.guest = { yaw: maker.act.yaw }; rig.glide(); showBack(); dirty = true; },
    goBack: function () { if (visiting) leaveMaker(); else rig.reset(); showBack(); dirty = true; },
    visitMoon: function (focus) { if (rig.other) return; visiting = false; layers.visitMoon(ui.say, focus); },
    talkToMaker: function (on) { if (on !== talking) { talking = on; alone = 0; maker.meet(on); dirty = true; } },
    makerWords: maker.words,
    holdJeep: function (on) { jeep.paused = on; dirty = true; },
    makeRoom: function (x, y) { room.toX = x; room.toY = y; dirty = true; },
    start: function () { if (rig.away) { rig.away = false; rig.glide(); } rig.touched(); setTimeout(watchSpeed, 5000); setTimeout(function () { started = true; layers.settle(); }, 2500); }
  };
  function leaveMaker() { visiting = false; rig.guest = null; rig.glide(); showBack(); dirty = true; }
  /* What the extra layers may use. They are separate files, loaded only once they are turned on */
  var layers = app.layers = BO.buildLayers({
    globe: globe, camera: camera, rig: rig, still: reduceMotion, now: now, state: state,
    live: function () { return state.live; }, project: function (p, size) { return projectAt(p, size); }, followed: function () { return project(track()); },
    keepFun: function (on) { state.fun = on; save(); }, toldFun: function () { state.funTold = true; save(); }, wake: function () { dirty = true; },
    visitMoon: function () { app.visitMoon(); }, home: function () { app.goBack(); }, makeRoom: function (x, y) { app.makeRoom(x, y); }
  });
  var ui = BO.buildUi(app);
  function refreshText() {
    var t = track(), ms = now(), at = t.source.locate(t, ms);
    ui.update(t, at, t.source.details(t, ms, at), ms);
  }

  /* ---- Taps on the scene ---- */
  var toCam = new THREE.Vector3(), onScreen = new THREE.Vector3();
  /* Screen position of a satellite, or null when it is off screen or behind the Earth */
  function project(t) { return t.model.visible ? projectAt(t.model.position, 2.6 * t.model.scale.x) : null; }
  function projectAt(p, size) {
    toCam.copy(p).sub(camera.position);
    var len = toCam.length(); toCam.divideScalar(len);
    var near = -toCam.dot(camera.position), miss = camera.position.lengthSq() - near * near;
    if (near > 0 && near < len && miss < BO.R * BO.R) return null;
    onScreen.copy(p).project(camera);
    if (onScreen.z > 1 || Math.abs(onScreen.x) > 1 || Math.abs(onScreen.y) > 1) return null;
    var h = holder.clientHeight;
    return { x: (onScreen.x + 1) / 2 * holder.clientWidth, y: (1 - onScreen.y) / 2 * h, r: size / len * h / (2 * Math.tan(camera.fov * BO.RAD / 2)) };
  }
  /* Turning the globe by hand also ends a visit to Nikhil */
  rig.onRoam = function (on) { if (on) visiting = false; else layers.leftMoon(); showBack(); dirty = true; };
  function showBack() { ui.offerBack(visiting || !!rig.roam || !!rig.other, rig.other && 'Earth'); }
  rig.onTap = function (x, y, finger) {
    var box = holder.getBoundingClientRect(), best = null, bestD = Infinity;
    x -= box.left; y -= box.top;
    if (rig.other) { if (!layers.tapMoon(x, y, finger)) layers.tap(x, y, finger); return; }
    BO.TRACKS.forEach(function (t) {
      var p = project(t); if (!p) return;
      var d = Math.hypot(p.x - x, p.y - y);
      if (d < Math.max(finger ? 34 : 24, p.r) && d < bestD) { best = t; bestD = d; }
    });
    if (best) return ui.showName(best);
    var m = makerOnScreen();
    if (m && Math.hypot(m.x - x, m.y - y) < Math.max(finger ? 26 : 16, m.r)) return ui.askMaker();
    var j = jeepOnScreen();
    if (j && Math.hypot(j.x - x, j.y - y) < Math.max(finger ? 32 : 22, j.r)) return ui.askJeep();
    if (layers.tap(x, y, finger)) return;
    /* Where does the tap meet the ground? */
    var ray = onScreen.set(x / box.width * 2 - 1, 1 - y / box.height * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    var b = ray.dot(camera.position), c = camera.position.lengthSq() - BO.R * BO.R, q = b * b - c;
    if (q < 0 || b > 0) return;
    ray.multiplyScalar(-b - Math.sqrt(q)).add(camera.position);
    ui.tapGround(BO.latLon(ray, now()));
  };

  var jeepAt = new THREE.Vector3(), path = new THREE.Vector3();
  /* Null as well when it is only a speck, so it never steals taps meant for the ground */
  function jeepOnScreen() {
    if (!jeep.placed) return null;
    var p = projectAt(globe.localToWorld(jeepAt.copy(jeep.car.position)), 0.75);
    return p && p.r > 4 ? p : null;
  }
  function makerOnScreen() { return projectAt(globe.localToWorld(jeepAt.copy(maker.middle)), 1.05); }
  function inView(p) { return !!projectAt(globe.localToWorld(jeepAt.copy(p)), 1); }
  function pathBelow(minutes) {
    var t = track(), ms = now() + minutes * 60000, ll = BO.latLon(t.source.locate(t, ms).pos, ms);
    return BO.onGlobe(ll.lat, ll.lon, 1, path);
  }

  /* 1 in full sun, 0 in the Earth's shadow */
  function sunlight(p) {
    var along = p.dot(BO.sunDir);
    if (along > 0) return 1;
    var off = Math.sqrt(Math.max(0, p.lengthSq() - along * along));
    return Math.min(1, Math.max(0, (off - BO.R * 0.985) / (BO.R * 0.025)));
  }

  /* ---- Drawing ---- */
  var basis = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), ORIGIN = new THREE.Vector3(), home = new THREE.Vector3(), north = new THREE.Vector3();
  function draw(dt) {
    var ms = now(), f = track();
    BO.sunDirection(ms, BO.sunDir);
    globe.rotation.y = rig.spin = BO.siderealAngle(ms);
    globe.userData.clouds.rotation.y = reduceMotion ? 0 : (ms / 1000 * 0.00004) % (Math.PI * 2);

    BO.TRACKS.forEach(function (t) {
      if (!state.shown[t.id]) { t.model.visible = t.line.mesh.visible = false; return; }
      var at = t.at = t.source.locate(t, ms), on = at.state === 'flying';
      t.model.visible = t.line.mesh.visible = on;
      if (!on) return;
      Y.copy(at.pos).normalize(); Z.copy(at.vel).addScaledVector(Y, -at.vel.dot(Y)).normalize(); X.crossVectors(Y, Z);
      t.model.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
      t.model.position.copy(at.pos);
      t.model.material.uniforms.lit.value = sunlight(at.pos);
      t.line.mesh.material.uniforms.strength.value = t === f ? 1 : 0.55;
      if (!(Math.abs(ms - t.lineAt) < 8000)) { t.line.set(t.source.path(t, ms, t.line.steps)); t.lineAt = ms; }
    });

    if (visiting) {
      /* Back to the satellite after a quiet while with the popup closed */
      alone = talking || rig.moving() ? 0 : alone + dt;
      if (alone > 25) leaveMaker();
    }
    if (visiting) { globe.updateMatrixWorld(); rig.update(dt, globe.localToWorld(home.copy(maker.middle)), north.set(0, 1, 0)); }
    else rig.update(dt, f.at.pos, f.at.vel);
    sky.position.copy(camera.position);
    BO.TRACKS.forEach(function (t) { t.model.scale.setScalar(Math.max(1, Math.min(6, camera.position.distanceTo(t.model.position) / 62))); });
    if (pin.visible) pin.scale.setScalar(Math.max(1.5, Math.min(7, camera.position.distanceTo(pin.getWorldPosition(X)) / 26)));
    camera.updateMatrixWorld();
    jeep.update(dt, inView, pathBelow);
    var m = makerOnScreen();
    maker.update(dt, !!m || visiting);
    ui.placeMaker(m && m.r > 6 ? m : null);
    layers.frame(dt, ms);
    ui.placeName(project);
    ui.placeJeep(jeepOnScreen());

    spot.visible = f.at.state === 'flying';
    spot.position.copy(f.at.pos).setLength(BO.R + 0.9);
    spot.lookAt(X.copy(spot.position).multiplyScalar(2));
    /* The ring draws over everything, so hide it once its patch of ground turns away */
    if (X.copy(camera.position).sub(spot.position).dot(spot.position) < BO.R * 4) spot.visible = false;
    /* and when it would sit on top of the satellite itself, as in the view from straight above */
    Y.copy(f.at.pos).sub(camera.position);
    if (X.copy(spot.position).sub(camera.position).angleTo(Y) < 3.4 * f.model.scale.x / Y.length()) spot.visible = false;
    renderer.render(scene, camera);
  }

  /* Full speed while something moves, half speed while it is just drifting, to keep laptops cool */
  var last = 0, raf = 0, textAt = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < (BO.lite ? (dirty || rig.moving() ? 31 : 47) : dirty || rig.moving() ? 0 : 31)) return;
    var dt = Math.min(0.1, (t - last) / 1000); last = t; dirty = false;
    slide(dt); draw(dt);
    if (t - textAt > 1000) { textAt = t; refreshText(); }
  }

  /* Struggling? Count frames for four seconds and go light by itself, unless Light mode was turned off by hand */
  function watchSpeed() {
    if (BO.lite || state.lite === 'off' || document.hidden) return;
    var from = performance.now(), n = 0;
    (function count() {
      if (document.hidden || BO.lite || state.lite === 'off') return;
      var gone = performance.now() - from; n++;
      if (gone < 4000) { requestAnimationFrame(count); return; }
      if (n / gone * 1000 < 24) { app.setLite('slow'); ui.wentLite(); }
    })();
  }

  window.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, button, a, #storyCard')) return;
    var turn = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
    if (turn) { rig.turn(turn[0], turn[1]); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') rig.zoom(0.88);
    else if (e.key === '-') rig.zoom(1.14);
  });

  function refresh() { BO.refreshTracks(state.shown).then(function () { BO.TRACKS.forEach(function (t) { t.lineAt = NaN; }); refreshText(); }); }
  document.addEventListener('visibilitychange', function () {
    cancelAnimationFrame(raf);
    BO.music.pause(document.hidden);
    if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); refresh(); }
  });
  window.addEventListener('online', refresh);
  setInterval(refresh, 30 * 60000);

  resize(); rig.snap();
  window.addEventListener('resize', function () { resize(); });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(holder);
  refreshText(); refresh();
  raf = requestAnimationFrame(frame);
  BO.app = app; BO.rig = rig;
  document.body.classList.add('ready');
})();
