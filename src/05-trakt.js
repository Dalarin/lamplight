  /* ---------- Trakt: через методы установленного плагина, токен не читаем ---------- */
  function trakt() {
    var api = window.TraktTV && window.TraktTV.api;
    return api && Lampa.Storage.get('trakt_token', '') && on('lamplight_trakt') ? api : null;
  }
  /* плагин Trakt догружается позже нас: ждём, только если вход выполнен */
  function traktWanted() { return !!Lampa.Storage.get('trakt_token', '') && on('lamplight_trakt'); }
  function waitTrakt(done) {
    var t0 = Date.now();
    (function check() {
      var api = trakt();
      if (api || !traktWanted() || Date.now() - t0 > 2500) return done(api);
      setTimeout(check, 100);
    })();
  }
  function traktItem(media, tv, extra) {
    var id = media && media.ids && media.ids.tmdb;
    if (!id) return null;
    var d = { id: id, source: 'tmdb', title: media.title, original_title: media.title, vote_average: +(media.rating || media.vote_average || 0), poster: media.poster || '' };
    if (tv) { d.name = media.title; d.original_name = media.title; }
    for (var k in extra) d[k] = extra[k];
    return d;
  }
  function call(fn) { return new Promise(function (ok) { try { Promise.resolve(fn()).then(ok, function () { ok(null); }); } catch (e) { ok(null); } }); }
  function within(ms, p) { return Promise.race([p, new Promise(function (ok) { setTimeout(function () { ok(null); }, ms); })]); }

  /* первым 12 дозапрашиваем описание, остальные как есть; без постера не показываем */
  function enrich(list) {
    return within(2500, Promise.all(list.slice(0, 12).map(function (d) {
      return new Promise(function (ok) { meta(d, function (m) { fill(d, m); ok(); }); });
    }))).then(function () { return list.filter(function (d) { return d.poster_path || d.poster; }); });
  }

  function localHistory() {
    var list = [];
    try { list = Lampa.Favorite.get({ type: 'history' }) || []; } catch (e) { }
    if (!Array.isArray(list)) return [];
    var last = load('online_watched_last', {});
    return list.slice(0, 40).map(function (src) {
      var d = {}, k, st = {};
      for (k in src) if (k !== 'params') d[k] = src[k];
      try { st = Lampa.Favorite.check(src) || {}; } catch (e) { }
      if (!d.id || st.viewed || st.thrown) return null;
      d.lg_progress = percent(d);
      if (d.lg_progress >= 90) return null;
      if (kind(d) === 'tv') {
        try {
          var w = last[Lampa.Utils.hash(d.original_title || d.original_name)];
          if (w && w.episode) {
            d.lg_at = [+w.season, +w.episode];
            d.lg_note = 'сезон ' + w.season + ', серия ' + w.episode;
            if (Lampa.Timeline.watchedEpisode) d.lg_progress = +Lampa.Timeline.watchedEpisode(d, w.season, w.episode) || 0;
          }
        } catch (e) { }
      }
      return d;
    }).filter(Boolean);
  }

  /* ---------- что посмотрено в Trakt: один запрос, компактно, обновление раз в 5 минут ---------- */
  var W = { t: 0, movies: {}, shows: {}, err: '' }, wWait = null;
  var U = {}; // запасной источник: «дальше смотреть» из Trakt, { id: { n, aired, next } }
  /* как call, но с причиной отказа */
  function ask(api, url) {
    return new Promise(function (ok) {
      function no(e) { ok({ err: e && e.status ? 'код ' + e.status : (e && e.message) || 'ошибка' }); }
      try { Promise.resolve(api.get(url)).then(function (r) { ok(Array.isArray(r) ? { list: r } : { err: 'не список' }); }, no); } catch (e) { no(e); }
    });
  }
  /* Trakt отдаёт списки страницами по 100: идём до конца, но не дальше 1000 */
  function askAll(api, url) {
    var all = [], first = '';
    function page(n) {
      return limit(ask(api, url + (url.indexOf('?') < 0 ? '?' : '&') + 'page=' + n + '&limit=100')).then(function (r) {
        if (!r.list) return n > 1 ? { list: all, err: 'страница ' + n + ': ' + r.err } : r;
        var x = r.list[0] && (r.list[0].movie || r.list[0].show), id = x && x.ids ? x.ids.trakt || x.ids.tmdb : '';
        if (n > 1 && id && id === first) return { list: all }; // сервер не понимает страницы
        if (n === 1) first = id;
        all = all.concat(r.list);
        return r.list.length < 100 || n >= 10 ? { list: all } : page(n + 1);
      });
    }
    return page(1);
  }
  function limit(p) { return within(20000, p).then(function (r) { return r || { err: 'нет ответа за 20 с' }; }); }
  function watchedAll(done) {
    var api = trakt();
    if (!api || typeof api.get !== 'function') return done(null);
    if (W.t && Date.now() - W.t < 3e5) return done(W);
    if (W.err && !wWait && Date.now() - (W.tried || 0) < 6e4) return done(W.t ? W : null); // после отказа не долбим сервер
    if (wWait) { wWait.push(done); return; }
    wWait = [done];
    Promise.all([
      askAll(api, '/sync/watched/movies'),
      askAll(api, '/sync/watched/shows?extended=full').then(function (r) { return r.list ? r : askAll(api, '/sync/watched/shows'); })
    ]).then(function (r) {
      var movies = {}, shows = {};
      /* списки независимы: не пришёл один, второй всё равно пригодится */
      if (r[0].list) {
        r[0].list.forEach(function (m) { if (m.movie && m.movie.ids && m.movie.ids.tmdb) movies[m.movie.ids.tmdb] = m.last_watched_at || 1; });
        W.movies = movies;
      }
      if (r[1].list) {
        r[1].list.forEach(function (w) {
          var sh = w.show;
          if (!sh || !sh.ids || !sh.ids.tmdb) return;
          var o = { aired: +sh.aired_episodes || 0, eps: {}, trakt: sh.ids.trakt, plays: +w.plays || 0 }, old = W.shows[sh.ids.tmdb];
          (w.seasons || []).forEach(function (se) {
            if (se.number > 0) o.eps[se.number] = (se.episodes || []).map(function (ep) { return ep.number; }); // спецвыпуски не считаем
          });
          /* серий в списке может не быть: точные, взятые с карточки, не теряем */
          if (!(w.seasons || []).length && old && old.full) { o.eps = old.eps; o.full = old.full; o.aired = old.aired; }
          shows[sh.ids.tmdb] = o;
        });
        W.shows = shows;
      }
      W.err = [r[0].err ? 'фильмы: ' + r[0].err : '', r[1].err ? 'сериалы: ' + r[1].err : ''].filter(Boolean).join('; ');
      if (r[0].list || r[1].list) W.t = Date.now();
      W.tried = Date.now();
      var list = wWait;
      wWait = null;
      list.forEach(function (f) { f(W.t ? W : null); });
    });
  }
  function showStat(o) {
    var n = 0, last = [0, 0];
    Object.keys(o.eps).forEach(function (s) {
      n += o.eps[s].length;
      o.eps[s].forEach(function (e) { if (+s > last[0] || (+s === last[0] && e > last[1])) last = [+s, e]; });
    });
    return { n: n, last: last };
  }
  /* серии одного сериала: маленький запрос при открытии карточки, раз в 5 минут */
  var pWait = {};
  function showProgress(m, cb) {
    if (pWait[m.id]) { pWait[m.id].push(cb); return; }
    pWait[m.id] = [cb];
    function done(ok) {
      var list = pWait[m.id] || [];
      delete pWait[m.id];
      list.forEach(function (f) { f(ok); });
    }
    var api = trakt(), o = W.shows[m.id], u = U[m.id];
    if (!api || typeof api.get !== 'function' || kind(m) !== 'tv' || !fromTmdb(m)) return done(false);
    if (o && o.full && Date.now() - o.full < 3e5) return done(true);
    function load2(id) {
      if (!id) return done(false);
      within(15000, call(function () { return api.get('/shows/' + id + '/progress/watched?hidden=false&specials=false'); })).then(function (r) {
        if (!r || !Array.isArray(r.seasons)) return done(false);
        var x = W.shows[m.id] || (W.shows[m.id] = { plays: 0 });
        x.trakt = id; x.aired = +r.aired || 0; x.full = Date.now(); x.eps = {};
        r.seasons.forEach(function (se) {
          if (se.number > 0) x.eps[se.number] = (se.episodes || []).filter(function (ep) { return ep.completed; }).map(function (ep) { return ep.number; });
        });
        x.next = r.next_episode && r.next_episode.number ? [r.next_episode.season, r.next_episode.number] : null;
        done(true);
      });
    }
    var id = (o && o.trakt) || (u && u.trakt);
    if (id) return load2(id);
    within(15000, call(function () { return api.get('/search/tmdb/' + m.id + '?type=show'); })).then(function (r) {
      var sh = Array.isArray(r) && r[0] && r[0].show;
      load2(sh && sh.ids && sh.ids.trakt);
    });
  }
  function epSeen(id, s, e) { var o = W.shows[id]; return !!(o && o.eps[s] && o.eps[s].indexOf(e) >= 0); }
  function addSeen(d, s, list) {
    if (kind(d) === 'movie') { W.movies[d.id] = new Date().toISOString(); return; }
    var o = W.shows[d.id] || (W.shows[d.id] = { aired: 0, eps: {} });
    o.eps[s] = o.eps[s] || [];
    list.forEach(function (e) { if (o.eps[s].indexOf(e) < 0) o.eps[s].push(e); });
  }

  /* что в Trakt уже посмотрено целиком */
  function traktDone(api) {
    return new Promise(function (ok) {
      if (!api || typeof api.get !== 'function') return ok({});
      watchedAll(function (w) {
        var out = {};
        if (w) {
          Object.keys(w.movies).forEach(function (id) { out['movie/' + id] = true; });
          Object.keys(w.shows).forEach(function (id) {
            var st = showStat(w.shows[id]);
            var o = w.shows[id], n = st.n || o.plays || 0;
            /* серий в списке нет: судим по числу просмотров, но «дальше смотреть» важнее */
            out['tv/' + id] = o.aired > 0 && n >= o.aired && !(U[id] && U[id].next) ? true : st.last;
          });
        }
        ok(out);
      });
    });
  }

