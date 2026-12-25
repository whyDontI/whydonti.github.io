/* What the Story card shows. The About text is ours; everything else is fetched when a tab is opened, then kept
   in the browser for a while. Nothing here is guessed: if a source fails we show the last saved copy with its date.

   Crew, events, launches: The Space Devs, Launch Library 2 (15 free requests an hour, so we ask rarely)
   ISS and NISAR photos: NASA Image and Video Library.   Hubble photos: ESA/Hubble picture of the month (CC BY 4.0) */
window.BO = window.BO || {};
(function () {
  var HOUR = 3600000, LL = 'https://ll.thespacedevs.com/2.3.0/';
  var pending = {};

  BO.ABOUT = {
    iss: {
      text: ['A science lab the size of a football field, where people have lived without a break since November 2000.',
        'Crews study health, materials, plants and the Earth below, in a weightlessness no lab on the ground can copy.',
        'NASA plans to retire it in the early 2030s. The exact year is still being decided.'],
      facts: [['Launched', '20 Nov 1998 (first part)'], ['Run by', 'NASA, Roscosmos, ESA, JAXA and CSA']],
      link: ['More from NASA', 'https://www.nasa.gov/international-space-station/']
    },
    hubble: {
      text: ['A telescope above the air, where the view of stars and galaxies is not blurred by the atmosphere.',
        'It was built to last about 15 years. Astronauts visited five times to repair and upgrade it, and it is still working.',
        'It is slowly sinking, but NASA does not expect it to come down before the mid 2030s.'],
      facts: [['Launched', '24 Apr 1990'], ['Run by', 'NASA and ESA']],
      link: ['More from NASA', 'https://science.nasa.gov/mission/hubble/']
    },
    tiangong: {
      text: ['China\'s space station. Its name means "Heavenly Palace".',
        'Three joined modules give its crew room to live and run experiments, usually for about six months at a time.'],
      facts: [['Launched', '29 Apr 2021 (first part)'], ['Run by', 'China Manned Space Agency']],
      link: ['More from the agency', 'https://en.cmse.gov.cn/']
    },
    astrosat: {
      text: ['India\'s first space telescope made for studying the sky. It looks at hot, busy things such as black holes and newborn stars.',
        'It can see the same star in ultraviolet light and X-rays at the same time, which our eyes can\'t see at all.',
        'It was built to last five years and is still working after more than eleven.'],
      facts: [['Launched', '28 Sep 2015'], ['Run by', 'ISRO, India']],
      link: ['More from ISRO', 'https://www.isro.gov.in/AstroSat.html']
    },
    nisar: {
      text: ['A radar that watches the ground move. India and the United States built it together, and the name is short for NASA-ISRO Synthetic Aperture Radar.',
        'Radar works at night and through clouds. NISAR maps almost all of the Earth\'s land and ice twice every 12 days.',
        'It helps people study earthquakes, melting ice, forests and farmland.'],
      facts: [['Launched', '30 Jul 2025'], ['Run by', 'NASA and ISRO']],
      link: ['More from NASA', 'https://science.nasa.gov/mission/nisar/']
    },
    cartosat: {
      text: ['A camera in space that helps people in India make very detailed maps.',
        'Its pictures help plan towns, roads and farms, and show where help is needed after a disaster.',
        'It was planned to work for five years, and is still listed as working.'],
      facts: [['Launched', '27 Nov 2019'], ['Run by', 'ISRO, India']],
      link: ['More from ISRO', 'https://www.isro.gov.in/Cartosat_3.html']
    }
  };
  /* Where to look when there is no feed of pictures we may show */
  BO.PHOTO_SITE = {
    tiangong: ['China Manned Space', 'https://en.cmse.gov.cn/multimedia/'],
    astrosat: ['ISRO on AstroSat', 'https://www.isro.gov.in/AstroSat.html'], cartosat: ['ISRO on Cartosat-3', 'https://www.isro.gov.in/Cartosat_3.html']
  };
  /* Names The Space Devs use. No `crewed` entry means nobody lives there. */
  var STATION = { iss: { name: 'International Space Station', program: 17 }, tiangong: { name: 'Tiangong space station', program: 19 } };
  BO.hasCrew = function (id) { return !!STATION[id]; };

  function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } }
  function write(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (err) {} }
  /* Fetched text is never trusted: only plain strings, and only https addresses */
  function str(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max || 160) : ''; }
  function https(v) { try { var u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch (err) { return ''; } }

  function get(url) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 15000);
    return fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) {
      if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
      return r.text();
    }).finally(function () { clearTimeout(timer); });
  }

  /* Gives { data, at, old }. `old` means the refresh failed and this is the last saved copy. Rejects when there is nothing at all. */
  function cached(name, keep, service, load) {
    var key = 'bo-story-' + name, saved = read(key), now = Date.now(), waitKey = 'bo-story-wait-' + service;
    if (!saved || !saved.data || !(saved.at <= now)) saved = null;
    if (saved && now - saved.at < keep) return Promise.resolve({ data: saved.data, at: saved.at });
    function fallback() { if (saved) return { data: saved.data, at: saved.at, old: true }; throw new Error('Nothing saved'); }
    var wait = +read(waitKey) || 0;
    if (now < wait && wait - now <= HOUR) return Promise.resolve().then(fallback);
    if (pending[key]) return pending[key];
    pending[key] = load().then(function (data) {
      var at = Date.now(); write(key, { at: at, data: data });
      return { data: data, at: at };
    }).catch(function (err) {
      /* Refused: leave the service alone for an hour. Anything else: a few minutes. */
      write(waitKey, Date.now() + (err.status ? HOUR : 5 * 60000));
      return fallback();
    }).finally(function () { delete pending[key]; });
    return pending[key];
  }

  /* ---- Crew ---- */
  /* Small copies kept in crew/, made by tools/bloborbit/build-crew-photos.mjs, which checks that NASA's caption names the person */
  var PORTRAITS = {
    'Anil Menon': ['jsc2025e067768', 'NASA/Robert Markowitz'],
    'Anna Kikina': ['jsc2025e067809_alt', 'NASA/Robert Markowitz'],
    'Jessica Watkins': ['jsc2026e035015_alt', 'NASA/Bill Stafford'],
    'Joshua Kutryk': ['jsc2026e034992_alt', 'NASA/Bill Stafford'],
    'Luke Delaney': ['jsc2026e034984_alt', 'NASA/Bill Stafford'],
    'Pyotr Dubrov': ['jsc2025e067906_alt', 'NASA/Robert Markowitz'],
    'Sergey Teteryatnikov': ['jsc2026e035005_alt', 'NASA/Bill Stafford']
  };
  /* For someone new, The Space Devs' own thumbnail, but only when it is marked as NASA's and free to reuse */
  function thumb(i) {
    var ok = i && i.single_use === false && i.license && i.license.name === 'NASA Image and Media Guidelines' && /^NASA\b/.test(i.credit);
    var src = ok ? https(i.thumbnail_url) : '';
    return /^https:\/\/thespacedevs-prod\.nyc3\.digitaloceanspaces\.com\/media\//.test(src) ? { src: src, credit: str(i.credit, 60) } : null;
  }
  /* { src, credit, link } or null when there is no picture we may show */
  BO.portrait = function (c) {
    var p = Object.prototype.hasOwnProperty.call(PORTRAITS, c.name) && PORTRAITS[c.name];
    return p ? { src: 'crew/' + p[0] + '.webp', credit: p[1], link: 'https://images.nasa.gov/details/' + p[0] } : c.photo || null;
  };
  function loadCrew() {
    return cached('crew', 4 * HOUR, 'll', function () {
      return get(LL + 'expeditions/?is_active=true&mode=detailed&limit=10&format=json').then(function (text) {
        var out = {}, seen = {};
        JSON.parse(text).results.forEach(function (x) {
          var station = x.spacestation && x.spacestation.name;
          (x.crew || []).forEach(function (c) {
            var a = c.astronaut;
            /* A finished expedition can stay marked active for weeks, so each person must also be marked as in space */
            if (!a || a.in_space !== true || seen[a.id]) return;
            seen[a.id] = 1;
            (out[station] = out[station] || []).push({
              name: str(a.name, 60), role: str(c.role && c.role.role, 40), team: str(x.name, 40),
              agency: str(a.agency && a.agency.name, 70).replace('National Aeronautics and Space Administration', 'NASA'), up: str(a.last_flight, 30),
              photo: thumb(a.image)
            });
          });
        });
        return out;
      });
    });
  }
  BO.storyCrew = function (id) {
    return loadCrew().then(function (r) { return { at: r.at, old: r.old, data: r.data[STATION[id].name] || [] }; });
  };

  /* ---- Plans ---- */
  function plan(x, kind) {
    var p = x.net_precision || x.date_precision, place = x.pad && x.pad.location;
    return {
      kind: kind, name: str(kind === 'launch' ? x.name.split(' | ').reverse().join(' on ') : x.name, 110), when: str(kind === 'launch' ? x.net : x.date, 30), precision: str(p && p.name, 20),
      sure: kind !== 'launch' || !!(x.status && x.status.abbrev === 'Go'),
      where: str(place && place.name, 90), what: str(x.type && x.type.name, 40),
      stations: (x.spacestations || []).map(function (s) { return str(s.name, 60); }),
      programs: (x.program || []).map(function (g) { return +g.id; })
    };
  }
  function plans(name, keep, path, kind) {
    return cached(name, keep, 'll', function () {
      return get(LL + path + '&format=json').then(function (text) { return JSON.parse(text).results.map(function (x) { return plan(x, kind); }); });
    });
  }
  function ahead(r) {
    return { at: r.at, old: r.old, data: r.data.filter(function (p) { return Date.parse(p.when) > Date.now() || !/^(Second|Minute|Hour|Day)$/.test(p.precision); }) };
  }
  /* { here, world }: plans for this object, and the next launches anywhere. Either can fail alone. */
  BO.storyPlans = function (id) {
    var st = STATION[id], fail = function () { return null; };
    var world = plans('launches', HOUR, 'launches/upcoming/?limit=6&hide_recent_previous=true', 'launch').then(ahead).catch(fail);
    if (!st) return world.then(function (w) { return { here: { data: [] }, world: w }; });
    var events = plans('events', 3 * HOUR, 'events/upcoming/?mode=detailed&limit=10', 'event').then(ahead).catch(fail);
    var visits = plans('visits-' + id, 3 * HOUR, 'launches/upcoming/?program=' + st.program + '&limit=5', 'launch').then(ahead).catch(fail);
    return Promise.all([world, events, visits]).then(function (r) {
      var here = null;
      if (r[1] || r[2]) {
        var mine = (r[1] ? r[1].data : []).filter(function (e) { return e.stations.indexOf(st.name) >= 0 || e.programs.indexOf(st.program) >= 0; })
          .concat((r[2] ? r[2].data : []).filter(function (e) { return e.programs.indexOf(st.program) >= 0; }));
        mine.sort(function (a, b) { return Date.parse(a.when) - Date.parse(b.when); });
        here = { data: mine.slice(0, 6), at: Math.min(r[1] ? r[1].at : Infinity, r[2] ? r[2].at : Infinity), old: !!((r[1] && r[1].old) || (r[2] && r[2].old)), part: !r[1] || !r[2] };
      }
      return { here: here, world: r[0] };
    });
  };

  /* ---- Photos ---- */
  function issPhotos() {
    /* The library cannot sort by date, so ask for this season's station photos and sort them here */
    var year = new Date(Date.now() - 60 * BO.DAY).getUTCFullYear();
    return get('https://images-api.nasa.gov/search?media_type=image&center=JSC&page_size=100&year_start=' + year +
      '&q=' + encodeURIComponent('orbited above Earth International Space Station')).then(function (text) {
      var list = JSON.parse(text).collection.items.map(function (i) {
        var d = i.data[0], about = str(d.description, 2000), id = str(d.nasa_id, 60);
        var small = (i.links || []).filter(function (l) { return /~small\.jpg$/.test(l.href); })[0] || (i.links || [])[0];
        var credit = /Credit:\s*([^.]{2,60})/.exec(about);
        return {
          id: id, title: str(d.title, 140), date: str(d.date_created, 30), src: https(small && small.href),
          credit: str(d.photographer, 60) || (credit ? credit[1].trim() : 'NASA'), link: 'https://images.nasa.gov/details/' + encodeURIComponent(id),
          by: /(photographed|taken|pictured|photo\w*) from (the )?(International Space Station|space station)/i.test(about) ? 'Taken from the ISS' : ''
        };
      }).filter(function (p) { return /^iss\d{3}e/.test(p.id) && p.src && p.date; })
        .sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 4);
      if (!list.length) throw new Error('No photos');
      return list;
    });
  }
  function nisarPhotos() {
    return get('https://images-api.nasa.gov/search?media_type=image&center=JPL&page_size=50&year_start=2025&q=NISAR').then(function (text) {
      var list = JSON.parse(text).collection.items.map(function (i) {
        var d = i.data[0], id = str(d.nasa_id, 60), title = str(d.title, 140);
        var small = (i.links || []).filter(function (l) { return /~small\.jpg$/.test(l.href); })[0];
        return {
          id: id, title: title, date: str(d.date_created, 30), src: https(small && small.href), credit: str(d.secondary_creator, 60), link: 'https://images.nasa.gov/details/' + encodeURIComponent(id),
          by: /artist/i.test(title) ? 'A drawing, not a photo' : /captures/i.test(title) ? 'Made with NISAR\'s radar' : ''
        };
      /* Only NASA's own pictures. Some in this search belong to others. */
      }).filter(function (p) { return p.credit === 'NASA/JPL-Caltech' && /NISAR|NASA-ISRO/.test(p.title) && p.src && p.date; })
        .sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 4);
      if (!list.length) throw new Error('No photos');
      return list;
    });
  }
  /* Their credits arrive as Python byte text, such as b'ESA/Hubble & NASA, J. Mu\xc3\xb1oz' */
  function credit(v) {
    var s = str(v, 400).replace(/^b(['"])([\s\S]*)\1$/, '$2').replace(/\\(['"])/g, '$1');
    try { return s.replace(/(\\x[0-9a-f]{2})+/g, function (m) { return decodeURIComponent(m.replace(/\\x/g, '%')); }); } catch (err) { return s; }
  }
  function hubblePhotos() {
    return get('https://esahubble.org/images/potm/feed/').then(function (text) {
      var items = [].slice.call(new DOMParser().parseFromString(text, 'text/xml').querySelectorAll('item'), 0, 4);
      if (!items.length) throw new Error('Empty feed');
      return Promise.all(items.map(function (it) {
        function field(n) { var e = it.querySelector(n); return e ? e.textContent : ''; }
        var link = https(field('link')), id = (/^https:\/\/esahubble\.org\/images\/(\w+)\/$/.exec(link) || [])[1];
        if (!id) return null;
        var p = { id: id, title: str(field('title'), 140), date: new Date(field('pubDate')).toISOString(), link: link, src: 'https://cdn.esahubble.org/archives/images/thumb700x/' + id + '.jpg', credit: '', by: '' };
        /* The feed has no photographer credits, and their licence asks for the full one */
        return get(link + 'api/json/').then(function (t) {
          var j = JSON.parse(t);
          p.credit = credit(j.Credit);
          if (j.Type === 'Observation' && [].concat(j.Facility).indexOf('Hubble Space Telescope') >= 0) p.by = 'Taken by Hubble';
          return p.credit ? p : null;
        }).catch(function () { return null; });
      })).then(function (list) {
        list = list.filter(Boolean);
        if (!list.length) throw new Error('No credits');
        return list;
      });
    });
  }
  BO.storyPhotos = function (id) {
    if (id === 'iss') return cached('photos-iss', 12 * HOUR, 'nasa', issPhotos);
    if (id === 'nisar') return cached('photos-nisar', 24 * HOUR, 'nasa', nisarPhotos);
    if (id === 'hubble') return cached('photos-hubble', 12 * HOUR, 'esa', hubblePhotos);
    return Promise.resolve(null);
  };
})();
