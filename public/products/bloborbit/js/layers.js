/* Switches for the extra layers. Each one is its own small file that is fetched the first time someone turns it on.
   A layer has: group (added to the turning globe), start(status), stop(), frame(dt, ms), and maybe tap(x, y, finger). */
window.BO = window.BO || {};
(function () {
  /* Flights stay hidden on the live site until adsb.lol accepts requests from our helper. See workers/bloborbit-flights/README.md */
  var FLIGHTS = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var LIST = [
    { id: 'weather', name: 'Weather now', about: 'Rain, snow, wind and cyclones', file: 'js/weather.js', kb: 12 },
    { id: 'flights', name: 'Flights now', about: 'Planes around a few big cities', file: 'js/flights.js', kb: 10 }
  ].filter(function (l) { return l.id !== 'flights' || FLIGHTS; });
  BO.buildLayers = function (ctx) {
    var running = [];
    function script(src) {
      return new Promise(function (done, fail) {
        var s = document.createElement('script'); s.src = src; s.onload = done;
        s.onerror = function () { s.remove(); fail(new Error('Not loaded')); };
        document.head.appendChild(s);
      });
    }
    function buildUi(list) {
      LIST.forEach(function (l) {
        var li = document.createElement('li'), box, text, ask;
        li.innerHTML = '<label class="show"><input type="checkbox"><span class="who"><b></b><small></small></span></label><p role="status" hidden></p><button type="button" class="pill small" hidden></button>';
        li.querySelector('b').textContent = l.name; li.querySelector('small').textContent = l.about;
        box = li.querySelector('input'); text = li.querySelector('p'); ask = li.querySelector('button');
        list.appendChild(li);
        /* parts: plain text, or [text, link] */
        function status() {
          text.textContent = ''; text.hidden = !arguments.length;
          [].forEach.call(arguments, function (p) {
            if (typeof p === 'string') { text.appendChild(document.createTextNode(p)); return; }
            var a = document.createElement('a'); a.textContent = p[0]; a.href = p[1]; a.target = '_blank'; a.rel = 'noopener noreferrer';
            text.appendChild(a);
          });
        }
        function off() {
          ask.hidden = true; status();
          if (l.on) { l.on.stop(); ctx.globe.remove(l.on.group); running.splice(running.indexOf(l.on), 1); l.on = null; }
          ctx.wake();
        }
        function on() {
          ask.hidden = true; status('Loading…');
          (BO[l.id] ? Promise.resolve() : script(l.file)).then(function () {
            if (!box.checked || l.on) return;
            l.on = BO[l.id](ctx); ctx.globe.add(l.on.group); running.push(l.on);
            l.on.start(status); ctx.wake();
          }).catch(function () { box.checked = false; status('This could not load. Check your connection and try again.'); });
        }
        box.addEventListener('change', function () {
          if (!box.checked) return off();
          if (!BO.lite || l.agreed) return on();
          status('This downloads about ' + l.kb + ' KB, and a little more while it stays on.');
          ask.textContent = 'Load it'; ask.hidden = false;
        });
        ask.addEventListener('click', function () { l.agreed = true; on(); box.focus(); });
      });
    }
    return {
      buildUi: buildUi,
      frame: function (dt, ms) { for (var i = 0; i < running.length; i++) running[i].frame(dt, ms); },
      tap: function (x, y, finger) { return running.some(function (l) { return l.tap && l.tap(x, y, finger); }); }
    };
  };
})();
