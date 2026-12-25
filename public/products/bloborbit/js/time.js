/* Time, sun position and coordinate frames.
   The scene is fixed to the stars: Y is the north pole, X points at the spring equinox. The Earth turns inside it. */
window.BO = window.BO || {};
(function () {
  var RAD = Math.PI / 180, DAY = 86400000;
  BO.EARTH_KM = 6371;
  BO.R = 100;                       // globe radius in scene units
  BO.RAD = RAD;
  BO.DAY = DAY;

  function julian(ms) { return ms / DAY + 2440587.5; }
  function wrap(deg) { return ((deg % 360) + 360) % 360; }

  /* How far the Earth has turned, in radians */
  BO.siderealAngle = function (ms) {
    var d = julian(ms) - 2451545, c = d / 36525;
    return wrap(280.46061837 + 360.98564736629 * d + 0.000387933 * c * c) * RAD;
  };

  /* Direction from the Earth to the sun (Meeus, low precision: good to about 0.01 degrees for centuries around now) */
  BO.sunDirection = function (ms, out) {
    var c = (julian(ms) - 2451545) / 36525;
    var meanLon = 280.46646 + 36000.76983 * c + 0.0003032 * c * c;
    var anomaly = wrap(357.52911 + 35999.05029 * c - 0.0001537 * c * c) * RAD;
    var centre = (1.914602 - 0.004817 * c) * Math.sin(anomaly) + 0.019993 * Math.sin(2 * anomaly) + 0.000289 * Math.sin(3 * anomaly);
    var lon = wrap(meanLon + centre) * RAD, tilt = (23.439291 - 0.0130042 * c) * RAD;
    return BO.toScene(Math.cos(lon), Math.cos(tilt) * Math.sin(lon), Math.sin(tilt) * Math.sin(lon), out);
  };

  /* Astronomy axes (Z up) to scene axes (Y up) */
  BO.toScene = function (x, y, z, out) { return (out || new THREE.Vector3()).set(x, z, -y); };

  /* Latitude and longitude to a point on the globe, in the globe's own turning frame */
  BO.onGlobe = function (lat, lon, radius, out) {
    var a = lat * RAD, o = lon * RAD, c = Math.cos(a);
    return BO.toScene(c * Math.cos(o) * radius, c * Math.sin(o) * radius, Math.sin(a) * radius, out);
  };

  /* Where on the ground a scene direction points. Returns degrees. */
  BO.latLon = function (v, ms) {
    var lon = Math.atan2(-v.z, v.x) - BO.siderealAngle(ms);
    return { lat: Math.asin(v.y / v.length()) / RAD, lon: wrap(lon / RAD + 180) - 180 };
  };
})();
