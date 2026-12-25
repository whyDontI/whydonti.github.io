/* Reads the packed map: coast distance, ground type, city glow and place names */
window.BO = window.BO || {};
(function () {
  function unpack(text, size) {
    var out = new Int16Array(size), at = 0;
    text.split(',').forEach(function (part) {
      var p = part.split('.'), v = parseInt(p[0], 36), n = p[1] ? parseInt(p[1], 36) : 1;
      while (n--) out[at++] = v;
    });
    return out;
  }
  var D = BO.earthData;
  var coast = unpack(D.coast, 360 * 181), ground = unpack(D.ground, 360 * 180);
  var glow = unpack(D.glow, 360 * 180), place = unpack(D.place, 720 * 360);

  function cell(grid, w, h, lat, lon) {
    var x = Math.floor((lon + 180) / 360 * w), y = Math.floor((90 - lat) / 180 * h);
    return grid[Math.max(0, Math.min(h - 1, y)) * w + ((x % w) + w) % w];
  }
  BO.map = {
    cities: D.cities,
    /* Degrees to the nearest coast: positive on land, negative at sea */
    coast: function (lat, lon) {
      var x = lon + 180, y = 90 - lat, x0 = Math.floor(x), y0 = Math.min(179, Math.floor(y)), fx = x - x0, fy = y - y0;
      var a = (x0 + 360) % 360, b = (x0 + 361) % 360, r = y0 * 360;
      return ((coast[r + a] * (1 - fx) + coast[r + b] * fx) * (1 - fy) + (coast[r + 360 + a] * (1 - fx) + coast[r + 360 + b] * fx) * fy) / 16;
    },
    ground: function (lat, lon) { return cell(ground, 360, 180, lat, lon) & 7; },
    mountain: function (lat, lon) { return (cell(ground, 360, 180, lat, lon) & 8) > 0; },
    glow: function (lat, lon) { return cell(glow, 360, 180, lat, lon) / 15; },
    placeName: function (lat, lon) { return D.names[cell(place, 720, 360, lat, lon)] || 'open water'; }
  };
})();
