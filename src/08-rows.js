  /* все вышедшие серии посмотрены, ждём новую */
  function caughtUp(d, doneMap) {
    var t = doneMap[key(d)], at = d.lg_at;
    if (t === true) return Promise.resolve(true);
    if (Array.isArray(t) && (!at || t[0] > at[0] || (t[0] === at[0] && t[1] > at[1]))) at = t;
    if (!at || !at[0]) return Promise.resolve(false); // не знаем, где остановились: оставляем
    return new Promise(function (ok) {
      meta(d, function (m) {
        var l = m && m.last;
        if (!l) return ok(false);
        if (at[0] > l[0] || (at[0] === l[0] && at[1] > l[1])) return ok(true);
        /* последняя вышедшая серия начата, но не досмотрена: оставляем */
        ok(at[0] === l[0] && at[1] === l[1] && !(at === d.lg_at && d.lg_progress > 0 && d.lg_progress < 90));
      });
    });
  }

  function continues(done) { waitTrakt(function (api) { continuesWith(api, done); }); }

  function continuesWith(api, done) {
    var local = localHistory(), watched = load('lamplight_watched', {});

    function finish(remote, doneMap) {
      var byId = {}, paused = {}, out = [];
      local.forEach(function (d) { byId[key(d)] = d; });
      remote.forEach(function (d) { paused[key(d)] = true; });
      remote.concat(local).forEach(function (d) {
        var id = key(d);
        if (watched[id] || out.some(function (o) { return key(o) === id; })) return;
        if (!paused[id] && kind(d) === 'movie' && doneMap[id] === true && !d.lg_progress) return;
        var l = byId[id];
        if (l && l !== d) { l.lg_progress = d.lg_progress || l.lg_progress; l.lg_note = d.lg_note || l.lg_note; l.lg_next = d.lg_next; d = l; }
        out.push(d);
      });
      /* сериалы из Trakt уже отобраны, местные проверяем */
      within(3000, Promise.all(out.slice(0, 30).map(function (d) {
        if (kind(d) === 'movie' || paused[key(d)]) return false;
        return caughtUp(d, doneMap).then(function (c) { d.lg_wait = c; });
      }))).then(function () {
        done(out.filter(function (d) { return !d.lg_wait; }).slice(0, 20));
      }, function () { done(out.slice(0, 20)); });
    }

    if (!api) return finish([], {});
    Promise.all([
      within(3000, call(function () { return api.getPlaybackProgress(); })),
      within(3000, call(function () { return api.upnext({ limit: 20, page: 1 }); })),
      within(3000, traktDone(api))
    ]).then(function (r) {
      var list = [], doneMap = r[2] || {};
      (Array.isArray(r[0]) ? r[0] : []).forEach(function (p) {
        var pr = Math.round(p.progress || 0);
        if (pr >= 90 || pr < 1) return;
        list.push(p.movie ? traktItem(p.movie, false, { lg_progress: pr }) : traktItem(p.show, true, { lg_progress: pr, lg_next: p.episode, lg_note: p.episode ? 'сезон ' + p.episode.season + ', серия ' + p.episode.number : '' }));
      });
      ((r[1] && r[1].results) || []).forEach(function (u) {
        var n = u.trakt_upnext_next_episode, t = +u.trakt_upnext_total || 0, w = +u.trakt_upnext_watched || 0;
        var it = traktItem(u, true, { lg_progress: t ? Math.round(100 * w / t) : 0, lg_next: n, lg_note: n && n.number ? 'дальше сезон ' + n.season + ', серия ' + n.number : '' });
        if (!it) return;
        var soon = n && n.first_aired && new Date(n.first_aired).getTime() > Date.now();
        U[it.id] = { trakt: u.ids && u.ids.trakt, n: w, aired: t, next: n && n.number && !soon ? [n.season, n.number] : null };
        if (!w) return; // ни одной серии не посмотрено: это не «продолжить»
        /* следующей серии нет, она ещё не вышла или всё вышедшее посмотрено */
        if (!n || (t && w >= t) || (n.first_aired && new Date(n.first_aired).getTime() > Date.now())) { doneMap[key(it)] = true; return; }
        list.push(it);
      });
      return enrich(list.filter(Boolean)).then(function (l) { finish(l, doneMap); });
    }).then(null, function () { finish([], {}); });
  }

  function addRows() {
    if (!Lampa.ContentRows || !Lampa.ContentRows.add) return;
    Lampa.ContentRows.add({
      name: 'LamplightContinue', title: 'Lamplight: продолжить просмотр', index: 0, screen: ['main'],
      call: function () {
        if (!on('lamplight_continue')) return;
        return function (cb) { continues(function (list) { if (list.length) cb({ title: 'Продолжить просмотр', lg_row: 'continue', results: list }); else cb(); }); };
      }
    });
    Lampa.ContentRows.add({
      name: 'LamplightWatchlist', title: 'Lamplight: список просмотра Trakt', index: 1, screen: ['main'],
      call: function () {
        if (!traktWanted()) return;
        return function (cb) {
          new Promise(waitTrakt).then(function (api) {
            return api ? within(3000, call(function () { return api.watchlist({ limit: 20, page: 1 }); })) : null;
          }).then(function (r) {
            var list = ((r && r.results) || []).map(function (d) { return traktItem(d, d.method === 'tv', {}); }).filter(Boolean);
            return enrich(list);
          }).then(function (list) { if (list.length) cb({ title: 'Список просмотра Trakt', lg_row: 'watchlist', results: list }); else cb(); }, function () { cb(); });
        };
      }
    });
  }

  /* ---------- ряды: скрыть, порядок, экранки, скрытые фильмы ---------- */
  function rowName(l) { return l.trakt_line_title || l.title || ''; }

  function arrange(lines) {
    var conf = load('lamplight_rows', {}), hide = conf.hidden || [], first = conf.first || [];
    var gone = load('lamplight_hidden', {}), cam = on('lamplight_nocam', false);
    var merged = trakt() && on('lamplight_continue') && lines.some(function (l) { return l.lg_row === 'continue'; });
    var known = load('lamplight_known', []), n0 = known.length;

    var out = lines.map(function (l) {
      var name = rowName(l);
      if (name && known.indexOf(name) < 0) known.push(name);
      if (hide.indexOf(name) >= 0 || (merged && l.trakt_row === 'upnext')) return null;
      if (!Array.isArray(l.results)) return l;
      var res = l.results.filter(function (d) { return !(d && d.id && (gone[key(d)] || (cam && camrip(d)))); });
      if (!res.length) return null;
      if (res.length === l.results.length) return l;
      var c = {}, k;
      for (k in l) c[k] = l[k];
      c.results = res;
      return c;
    }).filter(Boolean);

    if (known.length !== n0) Lampa.Storage.set('lamplight_known', known.slice(-40));
    function rank(l) {
      var i = first.indexOf(rowName(l));
      return i >= 0 ? i : l.lg_row === 'continue' ? 100 : l.lg_row === 'watchlist' ? 101 : 200;
    }
    return out.map(function (l, i) { return [rank(l), i, l]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (a) { return a[2]; });
  }
  function safeArrange(lines) {
    if (!on('lamplight_home') || !Array.isArray(lines)) return lines;
    try { return arrange(lines); } catch (e) { console.log('Lamplight', e && e.stack || e); return lines; }
  }

  function wrapMain() {
    var api = Lampa.Api;
    if (!api || !api.main || api.lamplight) return;
    var orig = api.main;
    api.lamplight = true;
    api.main = function (params, ok, fail) {
      var next = orig.call(api, params, function (data) {
        var out = safeArrange(data);
        ok(out && out.length ? out : data); // пустой экран не показываем
        setTimeout(restorePlace, 60);
      }, fail);
      return typeof next !== 'function' ? next : function (res, rej) { return next(function (d) { res(safeArrange(d)); }, rej); };
    };
  }

  function rowsMenu() {
    var back = Lampa.Controller.enabled().name, known = load('lamplight_known', []);
    function exit() { Lampa.Controller.toggle(back); }
    if (!known.length) return say('Сначала открой главный экран');
    function list() {
      var conf = load('lamplight_rows', {}), hide = conf.hidden || [], first = conf.first || [];
      Lampa.Select.show({
        title: 'Ряды главного экрана',
        items: known.map(function (n) {
          return { title: n, subtitle: hide.indexOf(n) >= 0 ? 'скрыт' : first.indexOf(n) >= 0 ? 'закреплён, место ' + (first.indexOf(n) + 1) : '', row: n };
        }),
        onSelect: function (a) { act(a.row); },
        onBack: exit
      });
    }
    function act(n) {
      var conf = load('lamplight_rows', {}), hide = conf.hidden || [], first = conf.first || [];
      var hidden = hide.indexOf(n) >= 0, pos = first.indexOf(n);
      Lampa.Select.show({
        title: n,
        items: [{ title: hidden ? 'Показать' : 'Скрыть', id: 'hide' }, { title: pos < 0 ? 'Закрепить сверху' : 'Выше', id: 'up' }].concat(pos >= 0 ? [{ title: 'Открепить', id: 'off' }] : []),
        onSelect: function (a) {
          if (a.id === 'hide') hide = hidden ? hide.filter(function (x) { return x !== n; }) : hide.concat(n);
          if (a.id === 'up') { if (pos < 0) first = first.concat(n); else if (pos > 0) { first.splice(pos, 1); first.splice(pos - 1, 0, n); } }
          if (a.id === 'off') first = first.filter(function (x) { return x !== n; });
          Lampa.Storage.set('lamplight_rows', { hidden: hide, first: first });
          say('Изменится после перезапуска Lampa');
          list();
        },
        onBack: list
      });
    }
    list();
  }

