/* Switches for the extra layers. Each one is its own small file, fetched the first time it is turned on.
   One marked `auto` turns itself on once the globe is running, unless someone switched it off or Light mode is on.
   A layer has: group (added to the turning globe), start(status), stop(), frame(dt, ms), and maybe tap(x, y, finger). */
window.BO = window.BO || {};
(function () {
  var LIST = [
    { id: 'weather', name: 'Weather now', about: 'Rain, snow, wind and cyclones', file: 'js/weather.js', kb: 12 },
    { id: 'toys', name: 'Just for fun', about: 'Pretend planes, balloons and visitors', file: 'js/toys.js', kb: 13, auto: true }
  ];
  BO.buildLayers = function (ctx) {
    var running = [];
    function script(src) {
      return new Promise(function (done, fail) {
        var s = document.createElement('script'); s.src = src; s.onload = done;
        s.onerror = function () { s.remove(); fail(new Error('Not loaded')); };
        document.head.appendChild(s);
      });
    }
    function buildUi(list, say) {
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
        function on(then) {
          ask.hidden = true; status('Loading…');
          (BO[l.id] ? Promise.resolve() : script(l.file)).then(function () {
            if (!box.checked) return;
            if (!l.on) { l.on = BO[l.id](ctx); ctx.globe.add(l.on.group); running.push(l.on); l.on.start(status); ctx.wake(); }
            if (then) then();
          }).catch(function () { if (l.on) return; box.checked = false; status('This could not load. Check your connection and try again.'); });
        }
        box.addEventListener('change', function () {
          if (l.auto) ctx.keepFun(box.checked);
          if (!box.checked) { l.agreed = false; return off(); }
          if (!BO.lite || l.agreed) return on();
          status('This downloads about ' + l.kb + ' KB, and a little more while it stays on.');
          ask.textContent = 'Load it'; ask.hidden = false;
        });
        ask.addEventListener('click', function () { l.agreed = true; on(); box.focus(); });
        l.turn = function (to, then) { l.agreed = box.checked = to; if (to) on(then); else off(); };
        /* Follows Light mode, but leaves alone what someone asked for by hand */
        if (l.auto) l.settle = function () {
          if (BO.lite) { if (box.checked && !l.agreed) { box.checked = false; off(); } return; }
          if (ctx.state.fun === false || box.checked) return;
          box.checked = true; on(ctx.state.funTold ? null : function () { ctx.toldFun(); say('Tap the little planes and balloons', 5000); });
        };
      });
    }
    /* The Moon stands among the fun things, so a visit borrows them if they are off. The visit itself is one more small file */
    var fun = LIST[1], lent = false, visit = null;
    return {
      visitMoon: function (say, focus) {
        lent = lent || !fun.on;
        fun.turn(true, function () {
          (BO.moonVisit ? Promise.resolve() : script('js/moon.js')).then(function () {
            visit = fun.on.visit = fun.on.visit || BO.moonVisit(ctx, fun.on.moon, ctx.home, ctx.makeRoom); visit.open(focus);
          }).catch(function () { say('The Moon could not load. Check your connection and try again', 4000); });
        });
      },
      leftMoon: function () { if (lent) setTimeout(function () { if (lent && !visit.isOpen()) { lent = false; fun.turn(false); } }, 4500); },
      tapMoon: function (x, y, finger) { return !document.body.classList.contains('ambient') && visit.tap(x, y, finger); },
      buildUi: buildUi,
      settle: function () { LIST.forEach(function (l) { if (l.settle) l.settle(); }); },
      frame: function (dt, ms) { for (var i = 0; i < running.length; i++) running[i].frame(dt, ms); },
      tap: function (x, y, finger) { return running.some(function (l) { return l.tap && l.tap(x, y, finger); }); }
    };
  };
})();
