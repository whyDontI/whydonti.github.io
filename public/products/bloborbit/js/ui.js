/* The bottom bar, its little panels, the info card and the start panel */
window.BO = window.BO || {};
(function () {
  var QUIET_AFTER = 7000;           // ms without input before the bar fades
  var $ = function (id) { return document.getElementById(id); };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  function dateText(ms) {
    var d = new Date(ms);
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + clock(ms);
  }
  function clock(ms) { return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }
  function shortDate(ms) { return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); }
  function ageText(ms) {
    var h = Math.abs(ms) / 3600000;
    return h < 1 ? 'under an hour' : h < 48 ? Math.round(h) + (Math.round(h) === 1 ? ' hour' : ' hours') : Math.round(h / 24).toLocaleString() + ' days';
  }

  /* app: { state, setDate(ms), goLive(), follow(id), show(id, on), setMusic(), save(), start() } */
  BO.buildUi = function (app) {
    var S = app.state, body = document.body, started = false, quietTimer = 0, open = null;
    var panels = { date: $('datePanel'), track: $('trackPanel'), music: $('musicPanel') };
    var buttons = { date: $('dateBtn'), track: $('trackBtn'), music: $('musicBtn') };

    /* ---- Fading ---- */
    function wake() {
      body.classList.remove('quiet');
      clearTimeout(quietTimer);
      if (started && !S.pinned && !open) quietTimer = setTimeout(rest, QUIET_AFTER);
    }
    function rest() {
      /* Someone moving through the bar with the keyboard should not lose it */
      var f = document.activeElement;
      if (f && $('bar').contains(f) && f.matches(':focus-visible')) { quietTimer = setTimeout(rest, QUIET_AFTER); return; }
      body.classList.add('quiet');
    }
    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focusin'].forEach(function (n) { window.addEventListener(n, wake, { passive: true }); });

    /* ---- Panels above the bar ---- */
    function openPanel(name) {
      open = name;
      Object.keys(panels).forEach(function (k) {
        panels[k].hidden = k !== name;
        buttons[k].setAttribute('aria-expanded', k === name ? 'true' : 'false');
      });
      if (name === 'date') fillDate();
      wake();
    }
    Object.keys(buttons).forEach(function (k) { buttons[k].addEventListener('click', function () { openPanel(open === k ? null : k); }); });
    $('scene').addEventListener('pointerdown', function () { if (open) openPanel(null); });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && open) { var b = buttons[open]; openPanel(null); b.focus(); }
    });

    /* ---- Date ---- */
    function fillDate() {
      var d = new Date(app.now()), y = String(d.getFullYear());
      while (y.length < 4) y = '0' + y;
      $('dateIn').value = y + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
      $('dateErr').hidden = true;
    }
    $('dateForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var ms = new Date($('dateIn').value).getTime(), bad = !$('dateIn').value || !isFinite(ms);
      $('dateErr').hidden = !bad;
      if (bad) return;
      app.setDate(ms); openPanel(null);
    });
    [$('liveBtn'), $('liveBtn2')].forEach(function (b) { b.addEventListener('click', function () { app.goLive(); openPanel(null); }); });

    /* ---- Tracking ---- */
    BO.TRACKS.forEach(function (t) {
      var li = document.createElement('li');
      li.innerHTML = '<label class="show"><input type="checkbox"><i class="dot"></i><span class="who"><b></b><small></small></span></label><button type="button" class="pill"></button>';
      li.querySelector('.dot').style.background = t.color;
      li.querySelector('b').textContent = t.name;
      li.querySelector('small').textContent = t.about;
      var box = li.querySelector('input'), btn = li.querySelector('button');
      box.setAttribute('aria-label', 'Show ' + t.name);
      box.addEventListener('change', function () { app.show(t.id, box.checked); drawTracks(); });
      btn.addEventListener('click', function () { app.follow(t.id); drawTracks(); });
      t.row = { box: box, btn: btn };
      $('trackList').appendChild(li);
    });
    function drawTracks() {
      BO.TRACKS.forEach(function (t) {
        var on = S.follow === t.id;
        t.row.box.checked = !!S.shown[t.id];
        t.row.btn.textContent = on ? 'Following' : 'Follow';
        t.row.btn.classList.toggle('on', on);
        t.row.btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        t.row.btn.setAttribute('aria-label', 'Follow ' + t.name);
      });
      setText($('trackName'), app.track().name);
    }

    /* ---- Music, info, pin ---- */
    function drawMusic() {
      var off = BO.music.muted || !BO.music.ctx;
      buttons.music.classList.toggle('muted', off);
      $('muteBtn').textContent = off ? 'Turn on' : 'Turn off';
      $('vol').value = Math.round(BO.music.volume * 100);
      $('volOut').textContent = $('vol').value + '%';
    }
    $('muteBtn').addEventListener('click', function () {
      if (!BO.music.ctx) { BO.music.muted = false; BO.music.start(); } else BO.music.muted = !BO.music.muted;
      BO.music.apply(); drawMusic(); app.save();
    });
    $('vol').addEventListener('input', function () {
      BO.music.volume = $('vol').value / 100;
      BO.music.apply(); drawMusic(); app.save();
    });
    function drawToggles() {
      $('infoCard').hidden = !S.info;
      $('infoBtn').setAttribute('aria-pressed', S.info ? 'true' : 'false');
      $('pinBtn').setAttribute('aria-pressed', S.pinned ? 'true' : 'false');
      $('pinBtn').title = S.pinned ? 'Let the bar fade' : 'Keep the bar visible';
    }
    $('infoBtn').addEventListener('click', function () { S.info = !S.info; drawToggles(); app.save(); app.refreshText(); });
    $('pinBtn').addEventListener('click', function () { S.pinned = !S.pinned; drawToggles(); app.save(); wake(); });

    /* ---- Start panel ---- */
    function begin(withMusic) {
      BO.music.muted = !withMusic;
      if (withMusic) BO.music.start();
      started = true;
      $('intro').classList.add('gone'); $('intro').inert = true;
      setTimeout(function () { $('intro').hidden = true; }, 1200);
      body.classList.add('started'); $('bar').inert = false; $('infoCard').inert = false;
      drawMusic(); wake(); app.start();
    }
    $('go').addEventListener('click', function () { begin(true); });
    $('goQuiet').addEventListener('click', function () { begin(false); });

    drawTracks(); drawToggles(); drawMusic();

    /* ---- Words ---- */
    return {
      /* at: what locate() returned for the followed object */
      update: function (track, at, info, ms) {
        var live = S.live, place = BO.map.placeName(info.lat, info.lon), before = at.state === 'before-launch';
        var saved = live && (info.origin === 'bundled' || ms - info.epoch > 2 * BO.DAY);
        var main, tag = '', note = '';
        if (before) { main = track.the + ' is not in space yet'; note = 'It launched on ' + track.launchText; }
        else main = (at.quality === 'good' ? 'Over ' : 'Maybe over ') + place;

        if (!before) {
          if (at.quality === 'guess') { tag = 'Rough guess'; note = 'Too far from today to know where it really is'; }
          else if (at.quality === 'estimate') { tag = 'Estimate'; note = 'Could be well off by this date'; }
          if (live && at.quality !== 'good') note = 'Orbit data is ' + ageText(ms - info.epoch) + ' old';
          else if (saved) { tag = tag || 'Saved data'; note = 'Orbit data from ' + shortDate(info.epoch) + ', so a little off'; }
          if (!live && ms - Date.now() > 5 * 365 * BO.DAY) note = track.the + ' may not be in orbit by then';
        }
        setText($('trackName'), track.name);
        setText($('place'), main);
        setText($('when'), live ? 'Live, ' + clock(ms) : dateText(ms));
        setText($('note'), note); $('note').hidden = !note;
        setText($('tag'), tag); $('tag').hidden = !tag;
        body.classList.toggle('unsure', !!tag);
        $('when').classList.toggle('live', live);
        $('liveBtn').hidden = live; $('liveBtn2').hidden = live;

        if (S.info) {
          var about = at.quality === 'good' ? '' : 'about ', km = function (n) { return about + Math.round(n).toLocaleString(); };
          setText($('iName'), track.name);
          setText($('iSpeed'), before ? 'Not flying yet' : km(info.speed) + ' km/h');
          setText($('iHeight'), before ? 'Not flying yet' : km(info.height) + ' km');
          setText($('iPlace'), before ? 'Not flying yet' : at.quality === 'guess' ? 'Only a guess' :
            Math.abs(info.lat).toFixed(1) + '° ' + (info.lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(info.lon).toFixed(1) + '° ' + (info.lon >= 0 ? 'E' : 'W'));
          setText($('iLap'), info.lapMin.toFixed(1) + ' minutes');
          setText($('iTilt'), info.tilt.toFixed(1) + '° to the equator');
          setText($('iData'), shortDate(info.epoch) + ', ' + clock(info.epoch) + ' (' + ageText(ms - info.epoch) + (ms >= info.epoch ? ' before' : ' after') + (live ? ' now)' : ' this date)'));
          setText($('iFrom'), info.origin === 'bundled' ? 'Saved copy' : info.origin === 'saved' ? 'Downloaded earlier' : 'Downloaded this visit');
        }
      }
    };
  };
})();
