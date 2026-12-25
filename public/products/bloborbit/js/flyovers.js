/* Places on the ground: city search, and when a satellite next flies over.
   A flyover is a pass that climbs at least 10 degrees above the horizon there. Its time is the highest point. */
window.BO = window.BO || {};
(function () {
  var RAD = BO.RAD, STEP = 60000, MIN_UP = 10, CHUNK = 1200;
  var loading = null, cities = null;

  function plain(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  /* The city list is only downloaded when someone first picks a place */
  BO.loadCities = function () {
    return loading || (loading = new Promise(function (done, fail) {
      var s = document.createElement('script');
      s.src = 'data/cities.js';
      s.onload = function () {
        cities = BO.cityRows.split('\n').map(function (row) {
          var c = row.split(';');
          return { name: c[0], area: (c[1] ? c[1] + ', ' : '') + c[2], lat: +c[3], lon: +c[4], key: plain(c[0]), other: plain(c[5]) };
        });
        BO.cityRows = null; done();
      };
      s.onerror = function () { loading = null; s.remove(); fail(new Error('No city list')); };
      document.head.appendChild(s);
    }));
  };

  /* Biggest cities first; names that start with the text come before names that only contain it */
  BO.findCities = function (text, limit) {
    var q = plain(text.trim()), first = [], rest = [];
    if (!q || !cities) return [];
    for (var i = 0; i < cities.length && first.length < limit; i++) {
      var c = cities[i];
      if (c.key.indexOf(q) === 0 || c.other.indexOf(q) === 0) first.push(c);
      else if (rest.length < limit && (c.key.indexOf(q) > 0 || c.other.indexOf(' ' + q) > 0)) rest.push(c);
    }
    return first.concat(rest).slice(0, limit);
  };

  /* A friendly name for a tapped spot */
  BO.nameSpot = function (lat, lon) {
    var best = null, near = 1.4;
    (cities || []).forEach(function (c) {
      var dy = c.lat - lat, dx = (((c.lon - lon) % 360 + 540) % 360 - 180) * Math.cos(lat * RAD), d = Math.sqrt(dx * dx + dy * dy);
      if (d < near) { near = d; best = c; }
    });
    if (best) return (near < 0.25 ? '' : 'Near ') + best.name;
    var n = BO.map.placeName(lat, lon);
    return n.charAt(0).toUpperCase() + n.slice(1);
  };

  function heightAbove(track, spot, ms) {
    var at = track.source.locate(track, ms);
    var ecf = satellite.eciToEcf(at.km, BO.siderealAngle(ms));
    return satellite.ecfToLookAngles({ latitude: spot.lat * RAD, longitude: spot.lon * RAD, height: 0 }, ecf).elevation / RAD;
  }

  /* Home in on the highest point between a and b */
  function highest(track, spot, a, b) {
    while (b - a > 500) {
      var m1 = a + (b - a) / 3, m2 = b - (b - a) / 3;
      if (heightAbove(track, spot, m1) < heightAbove(track, spot, m2)) a = m1; else b = m2;
    }
    var ms = (a + b) / 2;
    return { ms: ms, up: heightAbove(track, spot, ms) };
  }

  /* Can this orbit ever climb high enough over that latitude? */
  function canReach(track, spot) {
    var rec = track.orbit.rec, a = Math.cbrt(398600.44 / Math.pow(rec.no / 60, 2));
    var reach = Math.acos(BO.EARTH_KM * Math.cos(MIN_UP * RAD) / a) / RAD - MIN_UP + 1;
    return Math.abs(spot.lat) <= Math.min(rec.inclo / RAD, 180 - rec.inclo / RAD) + reach;
  }

  var job = 0;
  BO.stopFlyoverSearch = function () { job++; };
  /* Looks forward (dir 1) or back (dir -1) from ms, in short slices so the page keeps moving.
     Gives { ms, up, quality }, or { none: 'never' | 'range' | 'far' }. A newer search cancels an older one. */
  BO.findFlyover = function (track, spot, ms, dir) {
    var mine = ++job, span = track.source.range(track);
    return new Promise(function (done) {
      if (!canReach(track, spot)) return done({ none: 'never' });
      if (ms < span[0] || ms > span[1]) return done({ none: 'far' });
      /* Start one step behind, so a pass that peaks right at the start is still seen */
      var t = ms - dir * STEP, before = heightAbove(track, spot, t - dir * STEP), here = heightAbove(track, spot, t);
      function slice() {
        if (mine !== job) return;
        for (var i = 0; i < CHUNK; i++) {
          var next = t + dir * STEP;
          if (next < span[0] || next > span[1] || next < track.launch) return done({ none: 'range' });
          var after = heightAbove(track, spot, next);
          if (here > 0 && here >= before && here > after) {
            var top = highest(track, spot, t - STEP, t + STEP);
            if (top.up >= MIN_UP && (top.ms - ms) * dir > 0) {
              top.quality = track.source.locate(track, top.ms).quality;
              return done(top);
            }
          }
          before = here; here = after; t = next;
        }
        setTimeout(slice, 0);
      }
      slice();
    });
  };

  /* A little pin that stands on the globe and turns with it */
  BO.buildPin = function () {
    var cone = new THREE.ConeGeometry(0.42, 1.25, 6); cone.rotateX(Math.PI); cone.translate(0, 0.62, 0);
    var top = new THREE.IcosahedronGeometry(0.52, 1); top.translate(0, 1.4, 0);
    var dot = new THREE.IcosahedronGeometry(0.2, 0); dot.translate(0, 2, 0);
    var coral = BO.rgb('#f2776b');
    var pin = new THREE.Mesh(BO.mergeGeos([{ geo: cone, color: coral, glow: 0.6 }, { geo: top, color: coral, glow: 0.8 }, { geo: dot, color: BO.rgb('#fff3e4'), glow: 0.6 }]), BO.cozyMaterial());
    pin.visible = false;
    return pin;
  };
  BO.placePin = function (pin, spot) {
    pin.visible = !!spot;
    if (!spot) return;
    BO.onGlobe(spot.lat, spot.lon, BO.R + BO.landHeight(spot.lat, spot.lon), pin.position);
    pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pin.position.clone().normalize());
  };
})();
