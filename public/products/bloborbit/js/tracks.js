/* The things people can follow, and where they are at a given moment.

   To add a satellite: add an entry to BO.TRACKS, a model in models.js, and its line in data/orbit-snapshot.js.
   To add another kind of thing, such as a comet: give the entry its own `source` with
     locate(track, ms) -> { state, quality, pos, vel, ... }   (see `satellite` below)
     range(track)      -> [from, to] in ms, where flyover times can be worked out
     refresh(track)    -> Promise, called now and then while the page is open.
   The globe, camera, picker and info card only use what locate() returns. */
window.BO = window.BO || {};
(function () {
  var DAY = BO.DAY, HOUR = 3600000, RAD = BO.RAD;
  var KM = BO.R / BO.EARTH_KM;
  var MU = 398600.4418, J2 = 1.08262668e-3, EQ_KM = 6378.137;

  /* SGP4 drifts by a few km a day. Past CLOSE it is only an estimate, past FAR it is not used at all. */
  var CLOSE = 3 * DAY, FAR = 14 * DAY;
  var REFRESH = 6 * HOUR;           // CelesTrak allows one download every 2 hours
  var BACKOFF = 24 * HOUR;          // after any refusal, leave the service alone for a day
  var RETRY = 2 * HOUR;             // after a dropped connection

  function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (err) { return false; } }

  /* ---- Orbit data ---- */

  /* CelesTrak CSV: one header line, one data line */
  function parseCsv(text) {
    var rows = text.trim().split(/\r?\n/), keys = rows[0].split(','), vals = (rows[1] || '').split(','), o = {};
    keys.forEach(function (k, i) { o[k] = vals[i]; });
    return o;
  }

  function fromOmm(o, norad) {
    if (+o.NORAD_CAT_ID !== norad) throw new Error('Unexpected orbit data');
    return check(satellite.json2satrec(o));
  }
  function fromTle(l1, l2, norad) {
    if (+l1.slice(2, 7) !== norad) throw new Error('Unexpected orbit data');
    return check(satellite.twoline2satrec(l1, l2));
  }
  function check(rec) {
    if (rec.error || !isFinite(rec.jdsatepoch) || !(rec.no > 0)) throw new Error('Unreadable orbit data');
    return rec;
  }
  function epochOf(rec) { return (rec.jdsatepoch + (rec.jdsatepochF || 0) - 2440587.5) * DAY; }

  function adopt(track, rec, origin) {
    var epoch = epochOf(rec);
    if (track.orbit && track.orbit.epoch >= epoch) {
      if (track.orbit.epoch === epoch && origin !== 'bundled') track.orbit.origin = origin;
      return;
    }
    track.orbit = { rec: rec, epoch: epoch, origin: origin };
  }

  function loadSaved(track) {
    adopt(track, fromOmm(BO.orbitSnapshot[track.norad], track.norad), 'bundled');
    var saved = read('bo-orbit-' + track.norad);
    if (saved && saved.omm) try { adopt(track, fromOmm(saved.omm, track.norad), 'saved'); } catch (err) {}
  }

  function getText(url) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 12000);
    return fetch(url, { signal: ctl.signal }).then(function (r) {
      if (r.status !== 200) throw new Error('HTTP ' + r.status);
      return r.text();
    }).finally(function () { clearTimeout(timer); });
  }

  /* One polite download. The wait is written down before asking, so two tabs or a quick reload never ask twice. */
  function refreshSatellite(track) {
    var now = Date.now(), waitUntil = +read('bo-celestrak-wait') || 0, key = 'bo-orbit-' + track.norad;
    var saved = read(key) || {};
    if (now < waitUntil && waitUntil - now <= BACKOFF) return backup(track);
    if (saved.asked && now >= saved.asked && now - saved.asked < REFRESH) return Promise.resolve();
    saved.asked = now;
    if (!write(key, saved) && track.askedAt && now - track.askedAt < REFRESH) return Promise.resolve();
    track.askedAt = now;
    return getText('https://celestrak.org/NORAD/elements/gp.php?CATNR=' + track.norad + '&FORMAT=CSV').then(function (text) {
      var omm = parseCsv(text);
      adopt(track, fromOmm(omm, track.norad), 'fresh');
      write(key, { asked: now, omm: omm });
    }).catch(function (err) {
      write('bo-celestrak-wait', now + (err.name === 'AbortError' || (err instanceof TypeError) ? RETRY : BACKOFF));
      return backup(track);
    });
  }

  /* A second source, for the ISS only */
  function backup(track) {
    if (!track.backupUrl || (track.backupAt && Date.now() - track.backupAt < REFRESH)) return Promise.resolve();
    track.backupAt = Date.now();
    return getText(track.backupUrl).then(function (text) {
      var o = JSON.parse(text);
      adopt(track, fromTle(o.line1, o.line2, track.norad), 'fresh');
    }).catch(function () {});
  }

  /* ---- Position ---- */

  /* Far from the orbit data: a steady ellipse whose plane turns slowly because the Earth is not quite round.
     It never breaks or decays, but where the object is along the ellipse is only a guess. */
  function steadyOrbit(orbit, ms) {
    var r = orbit.rec, n = r.no / 60, a = Math.cbrt(MU / (n * n)), e = r.ecco, dt = (ms - orbit.epoch) / 1000;
    var p = a * (1 - e * e), k = 1.5 * J2 * (EQ_KM / p) * (EQ_KM / p) * n, ci = Math.cos(r.inclo), si = Math.sin(r.inclo);
    var node = r.nodeo - k * ci * dt, peri = r.argpo + k * (2 - 2.5 * si * si) * dt, M = (r.mo + n * dt) % (2 * Math.PI);
    var E = M; for (var i = 0; i < 6; i++) E = M + e * Math.sin(E);
    var cE = Math.cos(E), sE = Math.sin(E), b = Math.sqrt(1 - e * e), speed = n * a / (1 - e * cE);
    var cp = Math.cos(peri), sp = Math.sin(peri), cn = Math.cos(node), sn = Math.sin(node);
    function turn(x, y) {
      var u = x * cp - y * sp, v = x * sp + y * cp;
      return { x: u * cn - v * ci * sn, y: u * sn + v * ci * cn, z: v * si };
    }
    return { position: turn(a * (cE - e), a * b * sE), velocity: turn(-speed * sE, speed * b * cE) };
  }

  function sgp4(orbit, ms) {
    var pv = satellite.sgp4(orbit.rec, (ms - orbit.epoch) / 60000);
    return pv && pv.position && isFinite(pv.position.x) && isFinite(pv.velocity.x) ? pv : null;
  }

  function quality(track, ms) {
    var gap = Math.abs(ms - track.orbit.epoch);
    return gap <= CLOSE ? 'good' : gap <= FAR ? 'estimate' : 'guess';
  }

  var satelliteSource = {
    load: loadSaved,
    refresh: refreshSatellite,
    locate: function (track, ms) {
      var q = quality(track, ms), pv = q === 'guess' ? null : sgp4(track.orbit, ms);
      if (!pv) { q = 'guess'; pv = steadyOrbit(track.orbit, ms); }
      var p = pv.position, v = pv.velocity;
      return {
        state: ms < track.launch ? 'before-launch' : 'flying',
        quality: q,
        km: p,
        pos: BO.toScene(p.x * KM, p.y * KM, p.z * KM),
        vel: BO.toScene(v.x, v.y, v.z),
        speedKmS: Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
      };
    },
    /* The stretch of time where flyovers can be worked out at all */
    range: function (track) { return [track.orbit.epoch - FAR, track.orbit.epoch + FAR]; },
    /* One lap, centred on the object, for the soft orbit line */
    path: function (track, ms, steps) {
      var lap = this.periodMs(track), pts = [], guess = this.locate(track, ms).quality === 'guess';
      for (var i = 0; i <= steps; i++) {
        var t = ms + (i / steps - 0.5) * lap * 0.985;
        var p = ((!guess && sgp4(track.orbit, t)) || steadyOrbit(track.orbit, t)).position;
        pts.push(BO.toScene(p.x * KM, p.y * KM, p.z * KM));
      }
      return pts;
    },
    periodMs: function (track) { return 2 * Math.PI / track.orbit.rec.no * 60000; },
    details: function (track, ms, at) {
      var g = satellite.eciToGeodetic(at.km, BO.siderealAngle(ms)), rec = track.orbit.rec;
      return {
        lat: g.latitude / RAD, lon: g.longitude / RAD, height: g.height, speed: at.speedKmS * 3600,
        lapMin: 2 * Math.PI / rec.no, tilt: rec.inclo / RAD, epoch: track.orbit.epoch, origin: track.orbit.origin
      };
    }
  };

  BO.TRACKS = [
    {
      id: 'iss', name: 'ISS', the: 'The ISS', norad: 25544, color: '#ffb36b', source: satelliteSource,
      about: 'Space station', launch: Date.UTC(1998, 10, 20, 6, 40), launchText: '20 Nov 1998',
      backupUrl: 'https://api.wheretheiss.at/v1/satellites/25544/tles'
    },
    {
      id: 'hubble', name: 'Hubble', the: 'Hubble', norad: 20580, color: '#8fd3e8', source: satelliteSource,
      about: 'Space telescope', launch: Date.UTC(1990, 3, 24, 12, 34), launchText: '24 Apr 1990'
    },
    {
      id: 'tiangong', name: 'Tiangong', the: 'Tiangong', norad: 48274, color: '#f79ab0', source: satelliteSource,
      about: 'Space station', launch: Date.UTC(2021, 3, 29, 3, 23), launchText: '29 Apr 2021'
    },
    /* The rest stay hidden until someone picks them */
    {
      id: 'astrosat', name: 'AstroSat', the: 'AstroSat', norad: 40930, color: '#c9a6f0', source: satelliteSource, extra: true,
      about: 'Indian space telescope', launch: Date.UTC(2015, 8, 28, 4, 30), launchText: '28 Sep 2015'
    },
    {
      id: 'nisar', name: 'NISAR', the: 'NISAR', norad: 65053, color: '#ffd66b', source: satelliteSource, extra: true,
      about: 'Indian and US Earth radar', launch: Date.UTC(2025, 6, 30, 12, 10), launchText: '30 Jul 2025'
    },
    {
      id: 'cartosat', name: 'Cartosat-3', the: 'Cartosat-3', norad: 44804, color: '#9fe0b0', source: satelliteSource, extra: true,
      about: 'Indian mapping satellite', launch: Date.UTC(2019, 10, 27, 3, 58), launchText: '27 Nov 2019'
    }
  ];

  BO.loadTracks = function () { BO.TRACKS.forEach(function (t) { t.source.load(t); }); };
  /* One after another, so a refusal for the first stops the rest. Only what is showing: hidden ones never ask. */
  BO.refreshTracks = function (shown) {
    if (document.hidden || navigator.onLine === false) return Promise.resolve();
    return BO.TRACKS.filter(function (t) { return shown[t.id]; }).reduce(function (p, t) { return p.then(function () { return t.source.refresh(t); }); }, Promise.resolve());
  };
})();
