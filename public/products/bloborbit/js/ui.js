/* The bottom bar, its little panels, the info card and the start panel */
window.BO = window.BO || {};
(function () {
  var QUIET_AFTER = 7000;           // ms without input before the bar fades
  var AMBIENT_AFTER = 4000;         // the same in ambient mode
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
    var panels = { date: $('datePanel'), spot: $('spotPanel'), track: $('trackPanel'), music: $('musicPanel'), jeep: $('jeepPanel'), maker: $('makerPanel') };
    var buttons = { date: $('dateBtn'), spot: $('spotBtn'), track: $('trackBtn'), music: $('musicBtn'), jeep: $('jeepBtn'), maker: $('makerBtn') };

    /* ---- Fading ---- */
    function wake() {
      body.classList.remove('quiet');
      clearTimeout(quietTimer);
      if (started && !open && (!S.pinned || ambient.isOn())) quietTimer = setTimeout(rest, ambient.isOn() ? AMBIENT_AFTER : QUIET_AFTER);
    }
    function rest() {
      /* Someone moving through the bar with the keyboard should not lose it */
      var f = document.activeElement;
      if (f && $('bar').contains(f) && f.matches(':focus-visible')) { quietTimer = setTimeout(rest, QUIET_AFTER); return; }
      body.classList.add('quiet');
    }
    /* Browsers send a pointermove when only the page changed under a still mouse. That is not a person */
    var mouse = '';
    window.addEventListener('pointermove', function (e) {
      var at = e.screenX + ',' + e.screenY;
      if (at !== mouse) { mouse = at; wake(); }
    }, { passive: true });
    ['pointerdown', 'keydown', 'wheel', 'focusin'].forEach(function (n) { window.addEventListener(n, wake, { passive: true }); });

    /* ---- Ambient mode ---- */
    var ambient = BO.buildAmbient(function (on) {
      if (on) { openPanel(null); story.close(); $('ambientBtn').blur(); }
      body.classList.toggle('ambient', on);
      $('ambientBtn').textContent = on ? 'Leave ambient mode' : 'Ambient mode';
      $('ambientBtn').setAttribute('aria-pressed', on ? 'true' : 'false');
      if (!on) $('say').classList.remove('on');
      wake();
    }, say);
    $('ambientBtn').addEventListener('click', ambient.toggle);
    $('backBtn').addEventListener('click', function () { openPanel(null); app.goBack(); $('backBtn').blur(); });

    /* ---- Panels above the bar ---- */
    var story = BO.buildStory(app, { opened: function () { openPanel(null); if (S.info) { S.info = false; drawToggles(); app.save(); } } });
    function openPanel(name) {
      open = name;
      if (name) story.close();
      Object.keys(panels).forEach(function (k) {
        panels[k].hidden = k !== name;
        buttons[k].setAttribute('aria-expanded', k === name ? 'true' : 'false');
      });
      app.holdJeep(name === 'jeep'); app.talkToMaker(name === 'maker'); makeRoom();
      if (name === 'maker') $('makerGo').focus({ preventScroll: true });
      if (name === 'jeep') $('jeepGo').focus({ preventScroll: true });
      if (name === 'date') fillDate();
      if (name === 'spot') { BO.loadCities().catch(function () {}); lookAhead(); }
      wake();
    }
    /* Slide the picture out from behind the popup: up on a phone, to the left on a middling screen */
    function makeRoom() {
      if (open === 'maker') { var w = window.innerWidth; app.makeRoom(w >= 700 && w < 1400 ? -110 : 0, w < 700 ? panels.maker.offsetHeight / 2 + 20 : 0); }
      else if ($('storyCard').hidden) app.makeRoom(0, 0);
    }
    window.addEventListener('resize', function () { if (open === 'maker') makeRoom(); });
    Object.keys(buttons).forEach(function (k) { buttons[k].addEventListener('click', function () { openPanel(open === k ? null : k); }); });
    /* A tap that wakes the bar or closes a panel should not also pick a place */
    var ignoreTap = false;
    $('scene').addEventListener('pointerdown', function () {
      ignoreTap = body.classList.contains('quiet') || !!(open && open !== 'spot');
      if (open && open !== 'spot') openPanel(null);
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && open) { var b = buttons[open]; openPanel(null); b.focus(); }
      else if (e.key === 'Escape') ambient.leave();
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

    [['earlier', -1], ['later', 1]].forEach(function (b) {
      $(b[0]).addEventListener('click', function () { app.setDate(app.now() + b[1] * 600000); fillDate(); });
    });

    /* ---- Camera view ---- */
    var sayTimer = 0;
    function say(text, ms) {
      $('say').textContent = text; $('say').classList.add('on');
      clearTimeout(sayTimer); sayTimer = setTimeout(function () { $('say').classList.remove('on'); }, ms || 2200);
    }
    function drawView() {
      var v = BO.VIEWS.filter(function (v) { return v.id === S.view; })[0];
      $('viewBtn').title = 'View: ' + v.name; $('viewBtn').setAttribute('aria-label', 'Change view, now ' + v.name);
      return v;
    }
    $('viewBtn').addEventListener('click', function () {
      var at = BO.VIEWS.map(function (v) { return v.id; }).indexOf(S.view);
      app.setView(BO.VIEWS[(at + 1) % BO.VIEWS.length].id);
      say(drawView().name);
    });

    /* ---- Name label ---- */
    var named = null, nameTimer = 0;
    function hideNameSoon() {
      clearTimeout(nameTimer);
      nameTimer = setTimeout(function () {
        if ($('nameTag').matches(':hover, :focus-within')) return hideNameSoon();
        $('nameTag').classList.remove('on'); $('nameTag').inert = true;
      }, 5000);
    }
    function drawName() {
      if (!named) return;
      var on = S.follow === named.id;
      $('nameText').textContent = named.name;
      $('nameFollow').textContent = on ? 'Following' : 'Follow';
      $('nameFollow').disabled = on;
      $('nameFollow').setAttribute('aria-label', (on ? 'Following ' : 'Follow ') + named.name);
    }
    $('nameFollow').addEventListener('click', function () { app.follow(named.id); drawTracks(); drawName(); lookAhead(); $('nameFollow').blur(); hideNameSoon(); });

    $('nameStory').addEventListener('click', function () {
      if (S.follow !== named.id) { app.follow(named.id); drawTracks(); drawName(); }
      $('nameStory').blur(); hideNameSoon(); story.open();
    });

    $('jeepStay').addEventListener('click', function () { openPanel(null); $('jeepBtn').focus({ preventScroll: true }); });

    /* ---- Meet the maker ---- */
    $('makerDoing').textContent = app.makerWords;
    $('makerStay').addEventListener('click', function () { openPanel(null); if (!$('makerBtn').hidden) $('makerBtn').focus({ preventScroll: true }); });
    $('moonBtn').addEventListener('click', function () { openPanel(null); app.visitMoon(true); });
    $('meetBtn').addEventListener('click', function () { openPanel(null); app.visitMaker(); });
    $('introMeet').addEventListener('click', function () { begin(false); app.visitMaker(); });

    /* ---- Places and flyovers ---- */
    var found = [], lastTop = 0, spotJob = 0;
    function drawFound() {
      var list = $('cityList'); list.textContent = '';
      found.forEach(function (c) {
        var li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small');
        b.type = 'button'; b.textContent = c.name; s.textContent = c.area; b.appendChild(s);
        b.addEventListener('click', function () { chooseSpot({ name: c.name, lat: c.lat, lon: c.lon }); });
        li.appendChild(b); list.appendChild(li);
      });
      var typed = $('cityIn').value.trim();
      $('cityNone').hidden = !typed || found.length > 0;
      $('cityNone').textContent = 'No city by that name in the list. You can also tap the Earth.';
    }
    $('cityIn').addEventListener('input', function () {
      BO.loadCities().then(function () { found = BO.findCities($('cityIn').value, 5); drawFound(); }, function () {
        $('cityNone').hidden = false; $('cityNone').textContent = 'The city list could not load. You can still tap the Earth.';
      });
    });
    $('cityForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (found[0]) chooseSpot({ name: found[0].name, lat: found[0].lat, lon: found[0].lon });
    });
    function chooseSpot(s) {
      $('cityIn').value = ''; found = []; drawFound(); $('cityIn').blur();
      lastTop = 0; app.setSpot(s); lookAhead();
    }
    $('spotClear').addEventListener('click', function () { BO.stopFlyoverSearch(); spotJob++; app.setSpot(null); drawSpot(''); $('cityIn').focus(); });
    function drawSpot(text) {
      $('spotFound').hidden = !S.spot; $('spotHint').hidden = !!S.spot;
      if (S.spot) $('spotName').textContent = S.spot.name;
      $('spotText').textContent = text;
    }
    function gapText(ms) {
      var m = Math.round(Math.abs(ms) / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
      var t = d ? d + ' d ' + h % 24 + ' h' : h ? h + ' h ' + m % 60 + ' min' : m + ' min';
      return m < 1 ? 'right now' : ms > 0 ? 'in ' + t : t + ' ago';
    }
    function reachText(t) { return Math.round(t.orbit.rec.inclo / BO.RAD) + '°'; }
    function tell(t, r, dir, jumpedThere) {
      var name = t.the;
      if (r.none === 'never') return name + ' never flies over here. Its path only goes ' + reachText(t) + ' north and south of the equator.';
      if (r.none === 'far') return 'This date is too far from the orbit data to work out flyovers. Go back to live first.';
      if (r.none) return name + ' has no ' + (dir > 0 ? 'later' : 'earlier') + ' flyover here in the two weeks around the orbit data.';
      var off = r.quality === 'good' ? '' : ' Estimate: the time may be off.';
      return (jumpedThere ? name + ' flies over ' : 'Next: ' + name + ' flies over ') + gapText(r.ms - Date.now()) + ', on ' + dateText(r.ms) +
        ' your local time. It climbs ' + Math.round(r.up) + '° above the horizon.' + off;
    }
    /* Says when the next flyover is, without moving the clock */
    function lookAhead() {
      if (!S.spot) { drawSpot(''); return; }
      var t = app.track(), mine = ++spotJob;
      drawSpot('Looking…');
      BO.findFlyover(t, S.spot, app.now(), 1).then(function (r) { if (mine === spotJob) drawSpot(tell(t, r, 1, false)); });
    }
    [['prevFly', -1], ['nextFly', 1]].forEach(function (b) {
      $(b[0]).addEventListener('click', function () {
        var t = app.track(), dir = b[1], from = app.now(), mine = ++spotJob;
        /* Still at the flyover we just jumped to? Then look past it. */
        if (Math.abs(from - lastTop) < 900000) from = dir > 0 ? Math.max(from, lastTop) : Math.min(from, lastTop);
        drawSpot('Looking…');
        BO.findFlyover(t, S.spot, from + dir * 30000, dir).then(function (r) {
          if (mine !== spotJob) return;
          if (r.ms) { lastTop = r.ms; app.setDate(r.ms); }
          drawSpot(tell(t, r, dir, true));
        });
      });
    });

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
      btn.addEventListener('click', function () { app.follow(t.id); drawTracks(); lastTop = 0; });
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

    /* ---- Weather, fun things and light mode ---- */
    app.layers.buildUi($('layerList'), say);
    BO.liteBuilt = BO.lite;
    $('liteBox').checked = BO.lite;
    $('liteBox').addEventListener('change', function () {
      var thin = BO.liteBuilt; app.setLite($('liteBox').checked ? 'on' : 'off');
      say(BO.lite ? 'Light mode is on' : thin ? 'Light mode is off. All the trees come back on your next visit' : 'Light mode is off', 3500);
    });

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
    $('infoBtn').addEventListener('click', function () { S.info = !S.info; if (S.info) story.close(); drawToggles(); app.save(); app.refreshText(); });
    $('pinBtn').addEventListener('click', function () { S.pinned = !S.pinned; drawToggles(); app.save(); wake(); });

    /* ---- Start panel ---- */
    function begin(withMusic) {
      BO.music.muted = !withMusic;
      if (withMusic) BO.music.start();
      started = true;
      $('intro').classList.add('gone'); $('intro').inert = true;
      setTimeout(function () { $('intro').hidden = true; }, 1200);
      body.classList.add('started'); $('storyCard').inert = $('jeepBtn').inert = $('makerBtn').inert = false; $('bar').inert = $('ambientBtn').inert = $('backBtn').inert = false; $('infoCard').inert = false;
      drawMusic(); wake(); app.start();
    }
    $('go').addEventListener('click', function () { begin(true); });
    $('goQuiet').addEventListener('click', function () { begin(false); });

    drawTracks(); drawToggles(); drawMusic(); drawView(); drawSpot('');

    /* An invisible button rides on top of the jeep and of Nikhil, so the keyboard and screen readers can reach them too */
    function place(b, p) {
      if (!p) { if (!b.hidden && document.activeElement !== b) b.hidden = true; return; }
      b.hidden = false;
      b.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,-50%)';
    }

    /* ---- Words ---- */
    return {
      showName: function (t) {
        named = t; drawName();
        $('nameTag').inert = false; $('nameTag').classList.add('on'); hideNameSoon();
      },
      tapGround: function (ll) {
        if (!started || ignoreTap) return;
        function pick() { chooseSpot({ name: BO.nameSpot(ll.lat, ll.lon), lat: ll.lat, lon: ll.lon }); }
        if (open !== 'spot') openPanel('spot');
        BO.loadCities().then(pick, pick);
      },
      wentLite: function () { $('liteBox').checked = true; say('Light mode is on, to keep things smooth', 4000); },
      /* Only there while the camera is away from the satellite */
      offerBack: function (on, to) { $('backBtn').hidden = !on; $('backBtn').textContent = 'Back to ' + (to || app.track().name); },
      say: say,
      askJeep: function () { if (started) openPanel('jeep'); },
      askMaker: function () { if (started && !(ambient.isOn() && ignoreTap)) openPanel('maker'); },
      placeJeep: function (p) { place($('jeepBtn'), p); },
      placeMaker: function (p) { place($('makerBtn'), p); },
      /* Keeps the label beside its satellite */
      placeName: function (project) {
        if (!named || !$('nameTag').classList.contains('on')) return;
        var p = project(named);
        $('nameTag').style.visibility = p ? '' : 'hidden';
        if (!p) return;
        var w = $('nameTag').offsetWidth / 2 + 10, x = Math.max(w, Math.min(window.innerWidth - w, p.x));
        $('nameTag').style.transform = 'translate(' + x.toFixed(1) + 'px,' + Math.max(60, p.y - Math.min(110, p.r * 0.8) - 14).toFixed(1) + 'px) translate(-50%,-100%)';
      },
      /* at: what locate() returned for the followed object */
      update: function (track, at, info, ms) {
        story.check();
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
        setText($('trackName'), track.name); setText($('who'), track.name);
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
