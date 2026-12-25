/* Ambient mode: full screen, no buttons, and a screen that stays awake.
   Both extras depend on the browser, so the message says what really happened. */
(function () {
  var BO = window.BO, root = document.documentElement;

  /* changed(on) runs on entering and leaving, say(text) shows a short message */
  BO.buildAmbient = function (changed, say) {
    var on = false, full = false, lock = null, asking = null, told = false;
    var goFull = root.requestFullscreen || root.webkitRequestFullscreen;
    var touch = window.matchMedia('(pointer: coarse)').matches;

    function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
    function endFull() {
      try { var r = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (r && r.catch) r.catch(function () {}); } catch (err) {}
    }

    /* ---- Full screen ---- */
    function askFull() {
      if (isFull()) { full = true; return Promise.resolve(true); }
      if (!goFull) return Promise.resolve(false);
      return new Promise(function (done) {
        var timer = setTimeout(function () { done(isFull()); }, 1500);
        function end(ok) { clearTimeout(timer); done(ok); }
        try {
          var r = goFull.call(root);
          if (r && r.then) r.then(function () { end(true); }, function () { end(false); });
        } catch (err) { end(false); }
      });
    }
    function fullChanged() {
      if (isFull()) { if (on) full = true; }
      else if (on && full) leave();
    }
    document.addEventListener('fullscreenchange', fullChanged);
    document.addEventListener('webkitfullscreenchange', fullChanged);

    /* ---- Screen awake ---- */
    function askAwake() {
      if (lock) return Promise.resolve(true);
      if (asking) return asking;
      if (!navigator.wakeLock) return Promise.resolve(false);
      var p;
      try { p = navigator.wakeLock.request('screen'); } catch (err) { return Promise.resolve(false); }
      asking = p.then(function (got) {
        asking = null;
        if (!on) { got.release().catch(function () {}); return false; }
        lock = got; told = false;
        got.addEventListener('release', function () {
          if (lock !== got) return;
          lock = null;
          /* Hiding the page always lets go. Anything else, such as a low battery, is worth one more try */
          if (on && !document.hidden) askAgain();
        });
        return true;
      }, function () { asking = null; return false; });
      return asking;
    }
    function askAgain() {
      askAwake().then(function (ok) {
        if (ok || !on || document.hidden || told) return;
        told = true; say('The browser stopped keeping the screen awake, so it may turn off.', 6000);
      });
    }
    document.addEventListener('visibilitychange', function () { if (on && !document.hidden && navigator.wakeLock) askAgain(); });

    /* ---- In and out ---- */
    function enter() {
      if (on) return;
      on = true; full = false; told = false;
      changed(true);
      Promise.all([askFull(), askAwake()]).then(function (got) {
        if (!on) { if (got[0] && isFull()) endFull(); return; }
        told = !got[1];
        say((got[1] ? 'Ambient mode. The screen will stay awake while this page is showing.' : 'Ambient mode, but this browser won\'t keep the screen awake, so it may turn off.') +
          (got[0] ? '' : ' Full screen isn\'t available here.') +
          (touch ? ' Tap to bring the buttons back.' : ' Press Esc to leave.'), 6000);
      });
    }
    function leave() {
      if (!on) return;
      on = false;
      var held = lock; lock = null;
      if (held) held.release().catch(function () {});
      if (full && isFull()) endFull();
      full = false;
      changed(false);
    }
    return { toggle: function () { if (on) leave(); else enter(); }, leave: leave, isOn: function () { return on; } };
  };
})();
