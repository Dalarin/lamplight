  /* ---------- статус на карточке: в строке рейтинга, чтобы ничего не прыгало ---------- */
  var MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  function dayText(iso) {
    var d = new Date(iso), now = new Date();
    if (isNaN(d.getTime()) || iso === 1) return '';
    return ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() === now.getFullYear() ? '' : ' ' + d.getFullYear());
  }
  function minuteText(sec) { return 'остановка на ' + Math.max(1, Math.round(sec / 60)) + '-й минуте'; }

  function nextEpisode(m, o, last) {
    var l = m.last_episode_to_air, seasons = (m.seasons || []).filter(function (s) { return s.season_number > 0; }).sort(function (a, b) { return a.season_number - b.season_number; });
    if (!l) return null;
    for (var i = 0; i < seasons.length; i++) {
      var s = seasons[i].season_number;
      if (s < Math.max(1, last[0])) continue;
      for (var e = 1; e <= seasons[i].episode_count; e++) {
        if (s === last[0] && e <= last[1]) continue;
        if (s > l.season_number || (s === l.season_number && e > l.episode_number)) return null;
        if (!(o.eps[s] && o.eps[s].indexOf(e) >= 0)) return [s, e];
      }
    }
    return null;
  }

  /* возвращает { text, part, next } или null */
  function cardState(m) {
    if (kind(m) === 'movie') {
      var at = W.movies[m.id], local = { percent: 0, time: 0 };
      try { local = Lampa.Timeline.watched(m, true) || local; } catch (e) { }
      if (local.percent >= 1 && local.percent < 90) return { text: local.time ? minuteText(local.time) : 'просмотрено ' + Math.round(local.percent) + '%', part: local.percent };
      if (at) return { text: '✓ Просмотрен' + dayText(at), done: true };
      if (load('lamplight_watched', {})[key(m)] || local.percent >= 90) return { text: '✓ Просмотрен', done: true };
      return null;
    }
    var o = W.shows[m.id];
    var st = o && showStat(o);
    if (o && st.n) {
      var total = Math.max(o.aired || 0, 0);
      if (total && st.n >= total) return { text: '✓ Просмотрено всё вышедшее', done: true };
      var n = nextEpisode(m, o, st.last) || (o.full && o.next) || null;
      return { text: 'Просмотрено ' + st.n + (total ? ' из ' + total : '') + (n ? ', дальше сезон ' + n[0] + ', серия ' + n[1] : ''), part: total ? 100 * st.n / total : 0, next: n };
    }
    /* список не пришёл, но сериал есть в «дальше смотреть» */
    var u = U[m.id];
    if (u && u.n) {
      if (u.aired && u.n >= u.aired && !u.next) return { text: '✓ Просмотрено всё вышедшее', done: true };
      return { text: 'Просмотрено ' + u.n + (u.aired ? ' из ' + u.aired : '') + (u.next ? ', дальше сезон ' + u.next[0] + ', серия ' + u.next[1] : ''), part: u.aired ? 100 * u.n / u.aired : 0, next: u.next };
    }
    var w;
    try { w = load('online_watched_last', {})[Lampa.Utils.hash(m.original_title || m.original_name)]; } catch (e) { }
    return w && w.episode ? { text: 'Остановка: сезон ' + w.season + ', серия ' + w.episode } : null;
  }

  function drawState(root, m) {
    var line = root.find('.full-start-new__rate-line').first(), st = cardState(m);
    line.find('.lg-state').remove();
    root[st ? 'addClass' : 'removeClass']('lg-has-state');
    if (st) {
      var el = $('<div class="lg-state"></div>').append($('<span></span>').text(st.text));
      if (st.part > 0) el.append('<div class="lg-sbar"><i style="width:' + Math.min(100, Math.round(st.part)) + '%"></i></div>');
      line.append(el);
    }
    var b = root.find('.lg-mark');
    if (b.length) b.find('span').text(st && st.done ? '✓ Просмотрен' : 'Посмотрел');
    return st;
  }

  function cardMarks(root, m, link, alive) {
    if (!on('lamplight_marks')) return;
    drawState(root, m);
    if (kind(m) === 'movie' && traktWanted() && fromTmdb(m)) {
      var busy = false;
      var b = $('<div class="full-start__button selector lg-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5.2 5.2L20 7"/></svg><span>Посмотрел</span></div>');
      b.on('hover:focus', function () { try { link.items[0].last = b[0]; } catch (e) { } });
      b.on('hover:enter', function () {
        var st = cardState(m), api = trakt();
        if (st && st.done) return say('Уже отмечено');
        if (!api || !api.addToHistory) return say('Trakt недоступен');
        if (busy) return;
        busy = true;
        call2(function () { return api.addToHistory({ method: 'movie', id: m.id }); }).then(function (ok) {
          busy = false;
          if (!ok) return say('Trakt не принял отметку, попробуй ещё раз');
          addSeen(m);
          say('Отмечено в Trakt');
          if (alive()) drawState(root, m);
        });
      });
      var play = root.find('.full-start-new__buttons .button--play').first();
      if (play.length) play.after(b); else root.find('.full-start-new__buttons').first().prepend(b);
      drawState(root, m);
    }
    waitTrakt(function () {
      watchedAll(function (w) { if (w && alive()) drawState(root, m); });
      showProgress(m, function (ok) { if (ok && alive()) drawState(root, m); });
    });
  }

