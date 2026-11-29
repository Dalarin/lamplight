  /* ---------- хранение и мелочи ---------- */
  function load(name, def) {
    var v = Lampa.Storage.get(name, JSON.stringify(def));
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = def; } }
    return v && typeof v === 'object' ? v : def;
  }
  function trim(obj, max) {
    var k = Object.keys(obj);
    while (k.length > max) delete obj[k.shift()];
    return obj;
  }
  function kind(d) { return d.name || d.original_name ? 'tv' : 'movie'; }
  function key(d) { return kind(d) + '/' + d.id; }
  function say(text) { if (Lampa.Noty) Lampa.Noty.show(text); }
  function quality(d) { return kind(d) === 'tv' ? '' : String(d.quality || d.release_quality || '').toUpperCase(); }
  function camrip(d) { return /^(TS|TC|CAM|CAMRIP|HDCAM|HDTS|HDTC|TELESYNC|TELECINE)$/.test(quality(d)); }
  function fromTmdb(d) { return !d.source || d.source === 'tmdb' || d.source === 'cub'; }

  function request(path, ok, fail) {
    var net = new Lampa.Reguest();
    net.timeout(5000);
    net.silent(Lampa.TMDB.api(path + (path.indexOf('?') < 0 ? '?' : '&') + 'api_key=' + Lampa.TMDB.key() + '&language=' + Lampa.Storage.get('language', 'ru')), ok, fail || function () { });
  }

  /* ---------- логотипы: заранее и без подмены на глазах ---------- */
  var logoImgs = {}, logoWait = {};
  function preloadLogo(d, done) {
    var id = key(d);
    if (!on('lamplight_logo') || !fromTmdb(d)) return done && done(false);
    if (id in logoImgs) return done && done(logoImgs[id]);
    if (logoWait[id]) { if (done) logoWait[id].push(done); return; }
    logoWait[id] = done ? [done] : [];
    function end(img) {
      logoImgs[id] = img;
      trim(logoImgs, 20);
      var list = logoWait[id] || [];
      delete logoWait[id];
      list.forEach(function (f) { f(img); });
    }
    logo(d, function (src) {
      if (!src) return end(false);
      var img = new Image();
      img.onload = function () { end(img); };
      img.onerror = function () { end(false); };
      img.src = src;
    });
  }

  /* ---------- данные фильма из TMDB: для Trakt, где нет кадра и русского названия ---------- */
  var metaMem = null, metaTimer;
  function meta(d, done) {
    if (!metaMem) metaMem = load('lamplight_meta', {});
    var id = key(d);
    /* у сериалов выходят серии, поэтому данные обновляем раз в 12 часов */
    if (metaMem[id] && (kind(d) === 'movie' || Date.now() - (metaMem[id].t || 0) < 432e5)) return done(metaMem[id]);
    request(id, function (j) {
      if (!j || !j.id) return done(null);
      var m = { title: j.title || j.name, overview: (j.overview || '').slice(0, 400), poster_path: j.poster_path, backdrop_path: j.backdrop_path, vote_average: j.vote_average, date: j.release_date || j.first_air_date || '', original: j.original_title || j.original_name, t: Date.now() };
      if (j.last_episode_to_air) m.last = [j.last_episode_to_air.season_number, j.last_episode_to_air.episode_number];
      metaMem[id] = m;
      trim(metaMem, 150);
      clearTimeout(metaTimer);
      metaTimer = setTimeout(function () { Lampa.Storage.set('lamplight_meta', metaMem); }, 2000);
      done(m);
    }, function () { done(null); });
  }
  function fill(d, m) {
    if (!m) return d;
    d.title = m.title || d.title;
    if (kind(d) === 'tv') { d.name = d.title; d.original_name = m.original || d.original_name; d.first_air_date = m.date || d.first_air_date; }
    else d.release_date = m.date || d.release_date;
    d.original_title = m.original || d.original_title;
    ['overview', 'poster_path', 'backdrop_path', 'vote_average'].forEach(function (k) { if (m[k]) d[k] = m[k]; });
    return d;
  }

  /* ---------- прогресс ---------- */
  function percent(d) {
    try { return kind(d) === 'movie' && Lampa.Timeline ? +Lampa.Timeline.watched(d) || 0 : 0; } catch (e) { return 0; }
  }
  function seen(d) {
    try {
      var st = Lampa.Favorite.check(d);
      return !!(st && st.viewed) || percent(d) >= 90 || !!load('lamplight_watched', {})[key(d)];
    } catch (e) { return false; }
  }

