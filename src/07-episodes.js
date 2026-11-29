  /* ---------- ряд эпизодов ---------- */
  function paintEpisode(ep, m) {
    var d = ep && ep.data, el;
    if (!d || !d.episode_number || d.comeing || !ep.render) return;
    el = ep.render(true);
    if (!el || !el.classList || !el.classList.contains('full-episode')) return;
    var p = d.timeline ? +d.timeline.percent || 0 : 0, done = epSeen(m.id, d.season_number, d.episode_number) || p >= 90;
    $(el).find('.lg-check,.lg-ebar').remove();
    el.classList.add('lg-ep');
    el.classList[done ? 'add' : 'remove']('lg-ep-seen');
    if (done) $(el).append('<div class="lg-check">✓</div>');
    else if (p >= 1) $(el).append('<div class="lg-ebar"><i style="width:' + Math.round(p) + '%"></i></div>');
    if (!el.lampEp) {
      el.lampEp = true;
      el.addEventListener('hover:long', function (e) { e.stopImmediatePropagation(); episodeActions(ep, m, el); }, true);
    }
  }

  function episodes(line, m) {
    if (!on('lamplight_marks') || !line || !line.items) return;
    var moved = false;
    function paint() { line.items.forEach(function (ep) { paintEpisode(ep, m); }); }
    function goNext() {
      /* один раз и только пока в ряд не заходили */
      if (moved || line.last) return;
      var st = cardState(m), n = st && st.next, res = (line.data && line.data.results) || [], i;
      if (!n) return;
      for (i = 0; i < res.length; i++) if (res[i].season_number === n[0] && res[i].episode_number === n[1]) break;
      if (i === res.length) return;
      moved = true;
      for (var guard = 0; guard < 30; guard++) {
        var ep = line.items.filter(function (x) { return x.data && x.data.episode_number === n[1] && x.data.season_number === n[0]; })[0];
        if (ep) {
          line.active = line.items.indexOf(ep);
          line.last = ep.render(true);
          paint();
          return;
        }
        var was = line.items.length;
        line.active = was;
        line.emit('scroll');
        if (line.items.length === was) return;
      }
    }
    line.lampPaint = paint;
    line.use({ onPush: function (ep) { paintEpisode(ep, m); } });
    paint();
    goNext();
    waitTrakt(function () {
      function again(ok) { if (ok && document.body.contains(line.render(true))) { paint(); goNext(); } }
      watchedAll(again);
      showProgress(m, again);
    });

    episodeLine = line;
  }
  var episodeLine = null;

  function episodeActions(ep, m, el) {
    var api = trakt(), d = ep.data, s = d.season_number, e = d.episode_number, line = episodeLine;
    if (!api || !api.addToHistory || !line) return say('Войди в Trakt, чтобы отмечать серии');
    var back = Lampa.Controller.enabled().name, head = $(line.render(true)).find('.items-line__head').first();
    var upto = ((line.data && line.data.results) || []).filter(function (x) { return x.season_number === s && x.episode_number <= e && !x.comeing && !epSeen(m.id, s, x.episode_number); }).map(function (x) { return x.episode_number; });
    var seenNow = epSeen(m.id, s, e);
    function send(list) {
      call2(function () { return api.addToHistory({ ids: { tmdb: m.id }, season_number: s, episodes: list.map(function (n) { return { number: n }; }) }); }).then(function (ok) {
        if (!ok) return say('Trakt не принял отметку, попробуй ещё раз');
        addSeen(m, s, list);
        say(list.length > 1 ? 'Отмечено серий: ' + list.length : 'Отмечено в Trakt');
        line.lampPaint();
        var root = $('.lg').has(el);
        if (root.length) drawState(root.first(), m);
      });
    }
    var items = [];
    if (!seenNow) items.push({ title: 'Посмотрел', id: 'one' });
    if (upto.length > 1) items.push({ title: 'До этой включительно', id: 'upto' });
    if (!items.length) return say('Уже отмечено');
    function open(list, done) { actionBar(head, list, back, done, function () { head.removeClass('lg-acting'); }); head.addClass('lg-acting'); }
    open(items, function (a) {
      if (a.id === 'one') return send([e]);
      open([{ title: 'Отмена', id: 'no' }, { title: 'Да, отметить серий: ' + upto.length, id: 'yes' }], function (b) { if (b.id === 'yes') send(upto); });
    });
  }

  /* строка действий для ряда эпизодов */
  function actionBar(head, items, back, done, closed) {
    head.find('.lgh-acts').remove();
    var bar = $('<div class="lgh-acts"></div>')[0], last = null, open = true;
    function exit() {
      if (!open) return;
      open = false;
      $(bar).remove();
      closed();
      Lampa.Controller.toggle(back);
    }
    items.forEach(function (it) {
      $('<div class="lgh-act selector"></div>').text(it.title)
        .on('hover:focus', function () { last = this; })
        .on('hover:enter', function () { if (!open) return; exit(); done(it); })
        .appendTo(bar);
    });
    head.append(bar);
    Lampa.Controller.add('lamplight_eps', {
      toggle: function () { Lampa.Controller.collectionSet(bar); Lampa.Controller.collectionFocus(last || false, bar); },
      left: function () { if (window.Navigator && Navigator.canmove && Navigator.canmove('left')) Navigator.move('left'); },
      right: function () { if (window.Navigator && Navigator.canmove && Navigator.canmove('right')) Navigator.move('right'); },
      up: exit, down: exit, back: exit
    });
    Lampa.Controller.toggle('lamplight_eps');
  }

