/* The Story card: About, On board, Photos and What's next for the followed satellite.
   Fetched words only ever go in through textContent. */
window.BO = window.BO || {};
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var TABS = ['about', 'crew', 'photos', 'next'];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function link(text, url) { var a = el('a', '', text); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function inText(t) { return t.the.replace(/^The /, 'the '); }
  function day(ms, utc) { return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: utc ? 'UTC' : undefined }); }
  function time(ms) { return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }

  /* Say only as much of the date as the source is sure of */
  function whenText(p) {
    var ms = Date.parse(p.when), d = new Date(ms), y = d.getUTCFullYear();
    if (/^(Second|Minute|Hour)$/.test(p.precision)) return day(ms) + ', ' + (p.precision === 'Hour' ? 'around ' : '') + time(ms);
    if (p.precision === 'Day') return day(ms, true);
    if (p.precision === 'Month') return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
    var part = /^(Quarter|Half) (\d)$/.exec(p.precision);
    if (part) return (part[1] === 'Half' ? (part[2] === '1' ? 'First' : 'Second') + ' half' : ['First', 'Second', 'Third', 'Last'][part[2] - 1] + ' quarter') + ' of ' + y;
    return 'Some time in ' + y;
  }

  /* app: track(), state.   hooks: opened() closes other cards */
  BO.buildStory = function (app, hooks) {
    var card = $('storyCard'), body = $('storyBody'), tab = 'about', open = false, job = 0;

    function sourceLine(r, name, url) {
      var p = el('p', 'aside', r.old ? 'Couldn\'t refresh. Saved copy from ' + day(r.at) + ', ' + time(r.at) + '. ' : 'Checked ' + day(r.at) + ', ' + time(r.at) + '. ');
      p.appendChild(document.createTextNode('Source: ')); p.appendChild(link(name, url));
      return p;
    }
    var DEVS = ['The Space Devs', 'https://thespacedevs.com/'];
    function todayNote() { return app.state.live ? null : el('p', 'today', 'As of today, not the date you picked.'); }
    function failed(what) { return el('p', '', 'Couldn\'t load ' + what + ' right now. Try again in a little while.'); }

    /* Everyone gets a helmet. A portrait then covers it, if there is one, so nothing moves when it arrives or fails. */
    var HELMET = '<svg viewBox="0 0 56 56" aria-hidden="true"><path fill="#cfc3dc" d="M6 56l5-11 9-4h16l9 4 5 11z"/><path fill="#ffb36b" d="M17 41h22l2 5H15z"/><path fill="#fff3e4" d="M28 8l12 4 6 11-2 13-7 6H19l-7-6-2-13 6-11z"/><path fill="#e2d3e4" d="M28 8l12 4 6 11-2 13-7 6h-5l7-9 1-12-5-7z"/><path fill="#3d2c5e" d="M20 17h16l6 7-2 9-6 4H22l-6-4-2-9z"/><path fill="#7a62a8" d="M20 17h8L18 34l-2-1-2-9z"/><path fill="#cfc3dc" d="M7 23h4v11H7zM45 23h4v11h-4z"/></svg>';
    var wanted = false;
    function face(c, li) {
      var box = el('span', 'face'); box.innerHTML = HELMET; li.appendChild(box);
      return { box: box, name: c.name, photo: BO.portrait(c) };
    }
    function showFaces(faces, note) {
      function credits() {
        var by = faces.map(function (f) { return f.photo && f.photo.credit; }).filter(function (c, i, all) { return c && all.indexOf(c) === i; });
        note.textContent = by.length ? 'Portraits: ' + by.join(', ') + '. Cropped to fit. ' : '';
        if (by.length) note.appendChild(link('NASA image library', 'https://images.nasa.gov/'));
      }
      faces.forEach(function (f) {
        if (!f.photo) return;
        var img = el('img'), a = f.photo.link ? link('', f.photo.link) : null;
        img.alt = f.name; img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', function () { (a || img).remove(); f.photo = null; credits(); });
        if (a) { a.title = 'Photo: ' + f.photo.credit; a.appendChild(img); }
        f.box.appendChild(a || img); img.src = f.photo.src;
      });
      credits();
    }

    var draw = {
      about: function (t) {
        var a = BO.ABOUT[t.id], out = a.text.map(function (s) { return el('p', '', s); }), dl = el('dl');
        a.facts.forEach(function (f) { dl.appendChild(el('dt', '', f[0])); dl.appendChild(el('dd', '', f[1])); });
        var p = el('p', 'aside'); p.appendChild(link(a.link[0], a.link[1]));
        return Promise.resolve(out.concat(dl, p));
      },
      crew: function (t) {
        if (!BO.hasCrew(t.id)) return Promise.resolve([el('p', '', 'Nobody lives here. ' + t.name + ' works on its own, guided from the ground.')]);
        return BO.storyCrew(t.id).then(function (r) {
          if (!r.data.length) return [el('p', '', 'The source has no crew names for ' + t.name + ' right now.'), sourceLine(r, DEVS[0], DEVS[1])];
          var ul = el('ul', 'people'), note = el('p', 'aside'), faces = [], ask = null;
          r.data.forEach(function (c) {
            var li = el('li'), up = Date.parse(c.up);
            faces.push(face(c, li));
            li.appendChild(el('b', '', c.name));
            li.appendChild(el('span', '', [c.role, c.team].filter(Boolean).join(', ')));
            li.appendChild(el('span', '', c.agency));
            if (isFinite(up)) li.appendChild(el('span', '', 'Launched ' + day(up) + ', ' + Math.floor((Date.now() - up) / BO.DAY).toLocaleString() + ' days in space this trip'));
            ul.appendChild(li);
          });
          /* Light mode: pictures only when asked for */
          if (!BO.lite || wanted) showFaces(faces, note);
          else if (faces.some(function (f) { return f.photo; })) {
            ask = el('button', '', 'Show photos'); ask.type = 'button';
            ask.addEventListener('click', function () { wanted = true; ask.disabled = true; ask.textContent = 'Photos on'; showFaces(faces, note); });
          }
          return [todayNote(), el('p', 'lead', r.data.length + (r.data.length === 1 ? ' person' : ' people') + ' on board'), ask, ul, note, sourceLine(r, DEVS[0], DEVS[1])];
        }).catch(function () { return [failed('the crew')]; });
      },
      photos: function (t) {
        return BO.storyPhotos(t.id).then(function (r) {
          if (!r) {
            var none = el('p', '', 'I couldn\'t find a free photo feed for ' + t.name + '. The agency shares some on its own site: ');
            none.appendChild(link('China Manned Space', 'https://en.cmse.gov.cn/multimedia/'));
            return [none];
          }
          var newest = Date.parse(r.data[0] && r.data[0].date), out = [];
          out.push(el('p', 'lead', Date.now() - newest < 100 * BO.DAY ? 'Recent photos' : 'Latest photos found'));
          r.data.forEach(function (p) {
            var f = el('figure'), a = link('', p.link), img = el('img'), cap = el('figcaption');
            img.src = p.src; img.alt = p.title; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
            img.addEventListener('error', function () { a.hidden = true; });
            a.appendChild(img); f.appendChild(a);
            cap.appendChild(link(p.title, p.link));
            cap.appendChild(el('span', '', [day(Date.parse(p.date), true), p.by].filter(Boolean).join('. ')));
            cap.appendChild(el('span', '', 'Credit: ' + p.credit));
            f.appendChild(cap); out.push(f);
          });
          out.push(t.id === 'iss' ? sourceLine(r, 'NASA', 'https://images.nasa.gov/') : sourceLine(r, 'ESA/Hubble, CC BY 4.0', 'https://esahubble.org/copyright/'));
          return out;
        }).catch(function () { return [failed('photos')]; });
      },
      next: function (t) {
        function list(items) {
          var ul = el('ul', 'plans');
          items.forEach(function (p) {
            var li = el('li'), rough = !p.sure || !/^(Second|Minute|Hour)$/.test(p.precision);
            li.appendChild(el('b', '', p.kind === 'launch' ? p.name : p.what === 'EVA' ? 'Spacewalk: ' + p.name : p.name));
            li.appendChild(el('span', '', whenText(p) + (rough ? ' (date may change)' : '')));
            if (p.where) li.appendChild(el('span', '', p.where));
            ul.appendChild(li);
          });
          return ul;
        }
        return BO.storyPlans(t.id).then(function (r) {
          var out = [todayNote(), el('p', 'lead', 'For ' + inText(t))], seen = r.world || r.here;
          if (!r.here) out.push(failed('plans for ' + inText(t)));
          else {
            out.push(r.here.data.length ? list(r.here.data) : el('p', '', 'Nothing is listed for ' + inText(t) + ' right now.'));
            if (r.here.part) out.push(el('p', '', 'Part of this list couldn\'t load, so something may be missing.'));
          }
          out.push(el('p', 'lead', 'Next launches worldwide'));
          out.push(!r.world ? failed('launches') : r.world.data.length ? list(r.world.data.slice(0, 4)) : el('p', '', 'No launches are listed right now.'));
          out.push(el('p', 'aside', 'Times are your local time. Plans often change at short notice.'));
          if (r.here && r.here.old && r.world && !r.world.old) seen = r.here;
          if (seen && seen.at) out.push(sourceLine(seen, DEVS[0], DEVS[1]));
          return out;
        });
      }
    };

    function render() {
      if (!open) return;
      var t = app.track(), mine = ++job;
      $('storyName').textContent = t.name;
      TABS.forEach(function (n) {
        var b = $('tab-' + n), on = n === tab;
        b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
      });
      body.setAttribute('aria-labelledby', 'tab-' + tab);
      body.textContent = ''; body.scrollTop = 0;
      body.appendChild(el('p', 'aside', 'Loading…'));
      draw[tab](t).then(function (parts) {
        if (mine !== job) return;
        body.textContent = '';
        parts.filter(Boolean).forEach(function (p) { body.appendChild(p); });
      });
    }
    /* Keep the satellite in view beside the card, or above it on a phone */
    function makeRoom() {
      var r = card.getBoundingClientRect(), w = window.innerWidth;
      if (!open) app.makeRoom(0, 0);
      else if (r.width > w * 0.9) app.makeRoom(0, r.height / 2);
      else app.makeRoom(r.right > w / 2 - 120 ? r.right / 2 : 0, 0);
    }
    window.addEventListener('resize', makeRoom);
    function set(on) {
      if (on === open) return;
      open = on; card.hidden = !on;
      $('storyBtn').setAttribute('aria-expanded', on ? 'true' : 'false');
      document.body.classList.toggle('reading', on);
      makeRoom();
      if (on) { hooks.opened(); render(); }
    }
    TABS.forEach(function (n, i) {
      var b = $('tab-' + n);
      b.addEventListener('click', function () { tab = n; render(); });
      b.addEventListener('keydown', function (e) {
        var to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
        if (to === null) return;
        tab = TABS[(to + TABS.length) % TABS.length]; render(); $('tab-' + tab).focus(); e.preventDefault();
      });
    });
    $('storyBtn').addEventListener('click', function () { set(!open); });
    $('storyX').addEventListener('click', function () { set(false); $('storyBtn').focus(); });
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { set(false); $('storyBtn').focus(); } });

    var shown = '';
    return {
      open: function () { set(true); },
      close: function () { set(false); },
      /* Called every second: redraw only when the satellite, or live or picked time, has changed */
      check: function () {
        var now = app.state.follow + app.state.live;
        if (now !== shown) { shown = now; render(); }
      }
    };
  };
})();
