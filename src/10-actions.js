  /* ---------- долгое нажатие ---------- */
  function trailer(d, back) {
    request(key(d) + '/videos', function (j) {
      var list = ((j && j.results) || []).filter(function (v) { return v.site === 'YouTube'; });
      if (!list.length) return say('Трейлер не найден');
      list = list.filter(function (v) { return v.type === 'Trailer'; }).concat(list);
      var v = list[0], url = 'https://www.youtube.com/watch?v=' + v.key;
      if (Lampa.Platform.is('android') && Lampa.Storage.field('player_launch_trailers') === 'youtube') Lampa.Android.openYoutube(v.key);
      else {
        var item = { title: v.name, id: v.key, url: url, youtube: true, thumbnail: 'https://img.youtube.com/vi/' + v.key + '/default.jpg' };
        Lampa.Player.play(item);
        Lampa.Player.playlist([item]);
      }
    }, function () { say('Трейлер не загрузился'); });
  }

  /* ---------- отметка в Trakt: только по нажатию пользователя ---------- */
  function markItems(d) {
    var api = trakt();
    if (!api || !api.addToHistory || !fromTmdb(d)) return [];
    if (kind(d) === 'movie') return [{ title: 'Посмотрел', id: 'mark' }];
    var n = d.lg_next, out = [];
    if (n && n.number) out.push({ title: 'Посмотрел ' + n.season + '×' + n.number, id: 'mark' });
    return out.concat({ title: 'Посмотрел весь', id: 'markall' });
  }
  function mark(d, el, all) {
    var api = trakt(), n = d.lg_next;
    if (!api) return;
    var data = kind(d) === 'movie' ? { method: 'movie', id: d.id }
      : all ? { method: 'show', id: d.id, ids: { tmdb: d.id } }
        : { ids: { tmdb: d.id }, season_number: n.season, episodes: [{ number: n.number }] };
    call2(function () { return all ? api.addToHistory(data, 'all') : api.addToHistory(data); }).then(function (ok) {
      if (!ok) return say('Trakt не принял отметку, попробуй ещё раз');
      say('Отмечено в Trakt');
      if (all) W.t = 0; // список обновим при следующем запросе
      else addSeen(d, n && n.season, n && kind(d) !== 'movie' ? [n.number] : []);
      if (kind(d) === 'movie' || all) {
        var w = load('lamplight_watched', {});
        w[key(d)] = 1;
        Lampa.Storage.set('lamplight_watched', trim(w, 500));
        el.classList.add('lg-seen');
      }
    });
  }
  function call2(fn) { return new Promise(function (ok) { try { Promise.resolve(fn()).then(function () { ok(true); }, function () { ok(false); }); } catch (e) { ok(false); } }); }

  var passLong = false;
  function longPress(e) {
    var el = e.target, d = el.card_data;
    if (passLong || !d || !d.id || !home || !home.owns(el) || !on('lamplight_menu')) return;
    e.stopImmediatePropagation();
    var back = Lampa.Controller.enabled().name, st = {}, gone = load('lamplight_hidden', {}), id = key(d);
    var row = $(el).closest('.items-line').find('.items-line__title').text().trim();
    try { st = Lampa.Favorite.check(d) || {}; } catch (x) { }
    home.actions(el, back, [
      { title: st.book ? 'Убрать из закладок' : 'В закладки', id: 'book' },
      { title: st.wath ? 'Убрать из «Позже»' : 'Позже', id: 'wath' },
      { title: 'Трейлер', id: 'trailer' }
    ].concat(markItems(d), [
      { title: gone[id] ? 'Вернуть' : 'Скрыть', id: 'hide' },
      { title: 'Скрыть ряд', id: 'row' },
      { title: 'Ещё', id: 'all' }
    ]).filter(function (i) { return i.id !== 'row' || row; }), function (a) {
      if (a.id === 'markall') {
        /* отметка всего сериала только после подтверждения, первой стоит отмена */
        home.actions(el, back, [{ title: 'Отмена', id: 'no' }, { title: 'Да, отметить все серии', id: 'yes' }], function (b) { if (b.id === 'yes') mark(d, el, true); });
        return;
      }
      if (a.id === 'book' || a.id === 'wath') {
        Lampa.Favorite.toggle(a.id, d);
        say((st[a.id] ? 'Убрано: ' : 'Добавлено: ') + (a.id === 'book' ? 'закладки' : 'позже'));
      }
      if (a.id === 'trailer') trailer(d, back);
      if (a.id === 'mark') mark(d, el, false);
      if (a.id === 'hide') {
        if (gone[id]) delete gone[id]; else gone[id] = 1;
        Lampa.Storage.set('lamplight_hidden', trim(gone, 500));
        el.classList[gone[id] ? 'add' : 'remove']('lg-gone');
      }
      if (a.id === 'row') {
        var conf = load('lamplight_rows', {});
        conf.hidden = (conf.hidden || []).filter(function (x) { return x !== row; }).concat(row);
        Lampa.Storage.set('lamplight_rows', conf);
        say('Ряд исчезнет после перезапуска. Вернуть: Настройки, Lamplight, Ряды');
      }
      if (a.id === 'all') {
        passLong = true;
        var ev = document.createEvent('Event');
        ev.initEvent('hover:long', false, true);
        el.dispatchEvent(ev);
        passLong = false;
      }
    });
  }

