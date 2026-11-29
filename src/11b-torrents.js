  /* ---------- торренты: понятные строки, лучший выбор, озвучка, фильтры, склейка ----------
     Порядок и видимость меняем через методы экрана Lampa, запуск раздачи остаётся родным.
     Любая ошибка возвращает обычный экран. */
  var HEAVY = 25; // Мбит/с, порог на глаз: не измерен на приставке
  var STUDIOS = ['Red Head Sound', 'HDRezka', 'LostFilm', 'NewStudio', 'LE-Production', 'TVShows', 'AlexFilm', 'Jaskier', 'Кубик в Кубе', 'AniLibria', 'AniDUB', 'Amedia', 'Пифагор', 'Кураж-Бамбей', 'ViruseProject', 'NewComers', 'Ultradox', 'Невафильм', 'Мосфильм', 'ColdFilm', 'BaibaKo', 'IdeaFilm', 'Гоблин', 'Сыендук', 'SHIZA', 'AniStar', 'RuDub', 'Кириллица', 'Гаврилов', 'Володарский', 'Сербин'];

  var ORIG = 'Оригинал';
  var ISO = { en: 'eng', ja: 'jpn', ko: 'kor', fr: 'fre|fra', de: 'ger|deu', es: 'spa', it: 'ita', zh: 'chi|zho', pt: 'por', tr: 'tur', sv: 'swe', da: 'dan', no: 'nor', fi: 'fin', pl: 'pol', hi: 'hin', uk: 'ukr', nl: 'dut|nld' };
  /* озвучка, которую чаще выбирают в списке: для фильмов без своей истории */
  function favourite() {
    var f = load('lamplight_fav', {}), best = Object.keys(f).sort(function (a, b) { return f[b] - f[a]; })[0];
    return best && f[best] >= 2 ? [best] : [];
  }
  /* есть ли оригинальная дорожка: по дорожкам, иначе по названию */
  function hasOriginal(el, movie) {
    var lang = movie.original_language || '', iso = ISO[lang], t = String(el.Title || '');
    if (!lang || lang === 'ru') return false;
    var audio = (el.ffprobe || []).filter(function (a) { return a.codec_type === 'audio'; });
    if (audio.length && audio.some(function (a) { return a.tags && a.tags.language; })) {
      return audio.some(function (a) { var l = String((a.tags && a.tags.language) || '').toLowerCase(); return l === lang || (iso && iso.split('|').indexOf(l) >= 0); });
    }
    if (/(^|[^а-яa-z])(оригинал|original(?![a-z]| film| series)|ориг\.)/i.test(t)) return true;
    if (iso && new RegExp('(^|[^a-z])(' + iso + (lang === 'ja' ? '|jap' : '') + ')(?![a-z]|\\s*sub)', 'i').test(t)) return true;
    /* имя без кириллицы, русских студий и пометки RUS: обычный зарубежный релиз */
    return !/[а-яё]/i.test(t) && !/(^|[^a-z])(rus|dub|mvo|dvo|avo|ukr)([^a-z]|$)/i.test(t) && !STUDIOS.some(function (s) { return t.toLowerCase().indexOf(s.toLowerCase()) >= 0; });
  }

  function num(x, d) { return x.toFixed(d).replace('.', ','); }

  /* сезон и серии из названия; чего не поняли, то null */
  function parseEpisodes(title) {
    var t = ' ' + title.toLowerCase().replace(/х/g, 'x').replace(/–/g, '-') + ' ', m, r = { s: null, a: null, b: null };
    function ok(a, b) { return a > 0 && b >= a && b < 400; }
    if ((m = t.match(/\bs(\d{1,2})\s*-\s*s?(\d{1,2})\b(?!e)/)) || (m = t.match(/(?:сезоны?|seasons?)[:\s]*(\d{1,2})\s*-\s*(\d{1,2})(?!\d)(?!\s*(?:сери|из|of|эп|ep))/)) || (m = t.match(/(\d{1,2})\s*-\s*(\d{1,2})\s*(?:сезон|season)/))) {
      if (+m[2] > +m[1]) { r.s = []; for (var i = +m[1]; i <= +m[2] && r.s.length < 40; i++) r.s.push(i); return r; }
    }
    if ((m = t.match(/\bs(\d{1,2})\s*e(\d{1,3})\s*-\s*e?(\d{1,3})(?!\d)/)) || (m = t.match(/[^\dx](\d{1,2})x(\d{1,3})\s*-\s*(\d{1,3})(?![\dx])/))) {
      if (ok(+m[2], +m[3])) { r.s = [+m[1]]; r.a = +m[2]; r.b = +m[3]; return r; }
    }
    if ((m = t.match(/\bs(\d{1,2})\s*e(\d{1,3})(?!\d)/)) || (m = t.match(/[^\dx](\d{1,2})x(\d{1,3})(?![\dx])/))) { r.s = [+m[1]]; r.a = r.b = +m[2]; return r; }
    if ((m = t.match(/(\d{1,2})\s*-?(?:й|ий)?\s*(?:сезон|season)/)) || (m = t.match(/(?:сезон|season)[:\s]*(\d{1,2})(?!\d)/)) || (m = t.match(/\bs(\d{1,2})\b/)) || (m = t.match(/[^a-zа-я](?:тв|tv)-(\d{1,2})(?!\d)/))) r.s = [+m[1]];
    if ((m = t.match(/(\d{1,3})\s*-\s*(\d{1,3})\s*(?:сери|из\s|of\s|episode)/)) || (m = t.match(/(?:серии|серия|episodes?)[:\s]*(\d{1,3})\s*-\s*(\d{1,3})/))) { if (ok(+m[1], +m[2])) { r.a = +m[1]; r.b = +m[2]; } }
    else if ((m = t.match(/[[(]\s*(\d{1,3})\s*(?:из|of)\s*(\d{1,3})/))) { if (ok(1, +m[1])) { r.a = 1; r.b = +m[1]; } }
    else if ((m = t.match(/(\d{1,3})\s*(?:серия|episode)/)) || (m = t.match(/(?:серия|episode)[:\s]*(\d{1,3})(?!\d)/))) { r.a = r.b = +m[1]; }
    return r;
  }

  function parseVoices(el, movie) {
    var out = [], title = ' ' + (el.Title || '') + ' ', low = title.toLowerCase();
    function add(v) {
      v = String(v || '').trim();
      if (/^(d|dub|дб|дубл)/i.test(v) && v.length < 12) v = 'Дубляж';
      if (/^(original|оригинал|ориг\.?|eng|english)$/i.test(v)) v = ORIG;
      if (v && !out.some(function (o) { return o.toLowerCase() === v.toLowerCase(); })) out.push(v);
    }
    ((el.info && el.info.voices) || []).forEach(add);
    (el.ffprobe || []).forEach(function (a) {
      if (a.codec_type !== 'audio' || !a.tags) return;
      var name = a.tags.title || a.tags.handler_name || '', st = STUDIOS.filter(function (s) { return name.toLowerCase().indexOf(s.toLowerCase()) >= 0; })[0];
      if (st) add(st);
    });
    if (/дубляж|дублир|[|,/(\s](dub|дб)[|,/)\s]/.test(low)) add('Дубляж');
    STUDIOS.forEach(function (s) { if (low.indexOf(s.toLowerCase()) >= 0) add(s); });
    if (movie && hasOriginal(el, movie)) add(ORIG);
    if (!out.length && /многоголос|\bmvo\b|[|,\s]пм[|,\s]/.test(low)) add('Многоголосый');
    return out;
  }

  function parseRelease(el, movie) {
    var tv = kind(movie) === 'tv', p = { tv: tv, v: parseVoices(el, movie), bytes: +el.Size || 0, sd: +el.Seeders || 0, q: '' }, t = String(el.Title || ''), n = 1;
    var qn = el.info && +el.info.quality, m = t.match(/(2160|1080|720|480)\s*[pр]/i);
    p.q = qn >= 2160 || /\b(4k|uhd)\b|2160/i.test(t) ? '4K' : (qn || (m && +m[1])) ? (qn || m[1]) + 'p' : '';
    if (tv) {
      var e = parseEpisodes(t);
      p.s = e.s; p.a = e.a; p.b = e.b;
      p.plain = !e.s;
      if (e.a) n = e.b - e.a + 1;
      else if (e.s) n = e.s.reduce(function (sum, s) {
        var se = (movie.seasons || []).filter(function (x) { return x.season_number === s; })[0];
        return sum + (se ? se.episode_count : 0);
      }, 0);
    }
    p.n = p.plain ? 0 : n;
    var l = movie.last_episode_to_air, min = tv ? (movie.episode_run_time && movie.episode_run_time[0]) || (l && l.runtime) || 0 : movie.runtime || 0;
    p.per = p.n && p.bytes ? p.bytes / p.n : 0;
    p.rate = p.per && min ? p.per * 8 / 1e6 / (min * 60) : 0;
    p.type = (el.general && el.general.quality) || '';
    return p;
  }

  function wantNext(movie) {
    if (kind(movie) !== 'tv') return null;
    var st = cardState(movie), w;
    if (st && st.next) return st.next;
    try { w = load('online_watched_last', {})[Lampa.Utils.hash(movie.original_title || movie.original_name)]; } catch (e) { }
    return !W.shows[movie.id] && !U[movie.id] && w && w.episode ? [+w.season, +w.episode] : null;
  }
  function covers(p, w) { return !!(w && p.s && p.s.indexOf(w[0]) >= 0 && (p.s.length > 1 || !p.a || (p.a <= w[1] && p.b >= w[1]))); }
  function health(sd) { return sd >= 100 ? 'Быстро' : sd >= 20 ? 'Нормально' : 'Может не хватить'; }
  function epLabel(p) {
    if (!p.s) return '';
    if (p.s.length > 1) return 'Сезоны ' + p.s[0] + '–' + p.s[p.s.length - 1];
    return 'Сезон ' + p.s[0] + (p.a ? (p.a === p.b ? ', серия ' + p.a : ', серии ' + p.a + '–' + p.b) : ' целиком');
  }
  function similar(n) { return 'ещё ' + n + (n % 10 === 1 && n % 100 !== 11 ? ' похожая' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? ' похожие' : ' похожих'); }

  function Torrents(object, data) {
    var movie = object.movie, comp = object.activity.component, broken = false, first = true, mine = true, focused = false, voiced = false;
    var st = { s: 0, v: '', q: '', open: {} }, want = wantNext(movie), voice = load('lamplight_voice', {})[key(movie)] || favourite();
    var orig = {};
    ['sortResults', 'filtred', 'showResults', 'start'].forEach(function (n) { if (typeof comp[n] !== 'function') throw new Error('нет ' + n); orig[n] = comp[n]; });

    data.Results.forEach(function (el) { el.lg = parseRelease(el, movie); });

    function own(p) { return p.v.some(function (v) { return voice.indexOf(v) >= 0; }); }
    function score(el) {
      var p = el.lg;
      return (covers(p, want) ? 2000 : 0) + (p.s ? Math.max.apply(null, p.s) * 600 : 0) + (own(p) ? 300 : 0) + (p.q === '1080p' ? 120 : p.q === '4K' ? 60 : 0) + Math.min(p.sd, 400) / 4 - (p.rate > HEAVY ? 200 : 0) - (p.sd < 5 ? 300 : 0) - (p.rate > 0 && p.rate < 1.5 ? 500 : 0); // слишком маленькие: отрывки и музыка
    }
    function pass(el) { var p = el.lg; return !p || ((!st.s || (p.s && p.s.indexOf(st.s) >= 0)) && (!st.v || p.v.indexOf(st.v) >= 0) && (!st.q || p.q === st.q)); }
    function groupKey(p) { return [p.s && p.s.join('.'), p.a, p.b, p.v.slice().sort().join('+'), p.q, p.type].join('|'); }

    function fail(err) {
      if (!broken) console.log('Lamplight torrents', err && err.stack || err);
      broken = true;
      for (var n in orig) comp[n] = orig[n];
      comp.render().find('.lg-tbar,.lg-tnote,.lg-tdet,.lg-pop').remove();
      comp.render().removeClass('lg-ex');
    }

    /* первым делом наш порядок, но выбранную вручную сортировку уважаем */
    comp.sortResults = function (need) {
      if (broken) return orig.sortResults.call(comp, need);
      mine = first || need === 'popular';
      first = false;
      if (!mine) return orig.sortResults.call(comp, need);
      try { data.Results.forEach(function (el, i) { el.lgI = i; }); data.Results.sort(function (a, b) { return score(b) - score(a) || a.lgI - b.lgI; }); }
      catch (e) { fail(e); orig.sortResults.call(comp, need); }
    };

    /* родной фильтр получает уже склеенный список */
    comp.filtred = function () {
      if (broken) return orig.filtred.call(comp);
      var all = data.Results, view = all;
      try {
        /* к этому моменту Lampa сама нашла студии по своему списку: уточняем и пересортировываем */
        if (!voiced) {
          voiced = true;
          all.forEach(function (el) { if (el.lg) el.lg.v = parseVoices(el, movie); });
          if (mine) all.sort(function (a, b) { return score(b) - score(a) || a.lgI - b.lgI; });
        }
        var seen = {};
        view = [];
        all.forEach(function (el) {
          if (!el.lg || !pass(el)) return;
          el.lg.more = 0; el.lg.child = false; el.lg.best = false; el.lg.key = '';
          if (!mine || el.lg.plain) { view.push(el); return; }
          var k = groupKey(el.lg);
          el.lg.key = k;
          if (!seen[k]) { seen[k] = el; view.push(el); return; }
          seen[k].lg.more++;
          el.lg.child = true;
          if (st.open[k]) {
            var at = view.indexOf(seen[k]) + 1;
            while (view[at] && view[at].lg.child && view[at].lg.key === k) at++;
            view.splice(at, 0, el);
          }
        });
        var top = view[0];
        if (mine && top && !top.lg.plain && top.lg.sd >= 5 && (want ? covers(top.lg, want) : true)) top.lg.best = true;
      } catch (e) { fail(e); view = all; }
      data.Results = view;
      try { orig.filtred.call(comp); } finally { data.Results = all; }
    };

    function uniq(f) {
      var o = [];
      data.Results.forEach(function (el) { [].concat(f(el.lg) || []).forEach(function (x) { if (x && o.indexOf(x) < 0) o.push(x); }); });
      return o;
    }

    function refocus(target) {
      comp.start();
      var el = target();
      if (el) Lampa.Controller.collectionFocus(el, comp.render());
    }
    function rebuild(target) {
      object.page = 1;
      comp.applyFilter();
      refocus(target);
    }

    /* значения фильтра и сколько раздач останется с учётом остальных фильтров */
    function options(k) {
      var base = { s: st.s, v: st.v, q: st.q }, all = uniq(function (p) { return k === 's' ? p.s : k === 'v' ? p.v : p.q; });
      function count(val) {
        st[k] = val;
        var n = data.Results.filter(pass).length;
        st[k] = base[k];
        return n;
      }
      var out = all.map(function (v) { return { value: v, n: count(v) }; });
      if (k === 's') out.sort(function (a, b) { return b.value - a.value; });
      else if (k === 'q') out.sort(function (a, b) { return (parseInt(b.value === '4K' ? 2160 : b.value, 10) || 0) - (parseInt(a.value === '4K' ? 2160 : a.value, 10) || 0); });
      else out.sort(function (a, b) {
        function w(o) { return (voice.indexOf(o.value) >= 0 ? 4 : 0) + (o.value === ORIG ? 2 : 0) + (o.n ? 1 : 0); }
        return w(b) - w(a) || b.n - a.n;
      });
      return [{ value: k === 's' ? 0 : '', n: count(k === 's' ? 0 : ''), any: true }].concat(out);
    }
    var NAMES = { s: ['Сезон', 'все'], v: ['Озвучка', 'любая'], q: ['Качество', 'любое'] };
    function choose(k, value) {
      st[k] = value;
      st.open = {};
      /* озвучку, выбранную из списка, запоминаем сразу: это точный выбор */
      if (k === 'v' && value) { saveVoice([value], true); voice = [value]; voiced = false; }
      rebuild(function () { return comp.render().find('.lg-chip[data-chip="' + k + '"]')[0]; });
    }

    /* список под кнопкой, а не боковое меню */
    function popup(k, chip) {
      var pop = $('<div class="lg-pop"><div class="lg-pop__in"></div></div>'), inner = pop.children(), last = null, open = true;
      function close(after) {
        if (!open) return;
        open = false;
        pop.remove();
        if (after) after();
        else refocus(function () { return comp.render().find('.lg-chip[data-chip="' + k + '"]')[0]; });
      }
      options(k).forEach(function (o) {
        var it = $('<div class="lg-opt selector"></div>').append($('<span></span>').text(o.any ? NAMES[k][1] : k === 's' ? 'Сезон ' + o.value : o.value), $('<em></em>').text(o.n));
        if (o.value === st[k]) it.addClass('on');
        if (k === 'v' && !o.any && voice.indexOf(o.value) >= 0) it.find('span').append(' <small>твоя</small>');
        if (!o.n) it.addClass('none');
        it.on('hover:focus', function () {
          last = it[0];
          var y = Math.max(0, Math.min(it[0].offsetTop - pop[0].clientHeight / 2 + it[0].offsetHeight / 2, inner[0].scrollHeight - pop[0].clientHeight));
          inner[0].style.transform = 'translate3d(0,' + -y + 'px,0)';
        });
        it.on('hover:enter', function () {
          if (!o.n && !o.any) return say('С такими фильтрами раздач нет');
          close(function () { try { choose(k, o.value); } catch (e) { fail(e); } });
        });
        inner.append(it);
      });
      var box = comp.render().find('.explorer__files').first(), br = box[0].getBoundingClientRect(), cr = chip.getBoundingClientRect();
      pop.css({ left: cr.left - br.left + 'px', top: cr.bottom - br.top + 6 + 'px' });
      box.find('.lg-pop').remove();
      box.append(pop);
      function nav(d) { return function () { if (window.Navigator && Navigator.canmove && Navigator.canmove(d)) Navigator.move(d); }; }
      Lampa.Controller.add('lamplight_pop', {
        toggle: function () {
          Lampa.Controller.collectionSet(pop);
          Lampa.Controller.collectionFocus(last || pop.find('.lg-opt.on')[0] || false, pop);
        },
        up: nav('up'), down: nav('down'),
        left: function () { close(); }, right: function () { }, back: function () { close(); }
      });
      Lampa.Controller.toggle('lamplight_pop');
    }

    function bar() {
      var b = $('<div class="lg-tbar"></div>'), ks = [];
      if (uniq(function (p) { return p.s; }).length > 1) ks.push('s');
      if (uniq(function (p) { return p.v; }).length) ks.push('v');
      if (uniq(function (p) { return p.q; }).length > 1) ks.push('q');
      ks.forEach(function (k) {
        var hint = k === 'v' && !st.v && voice.length ? ', сначала ' + voice[0] : '';
        var c = $('<div class="lg-chip selector"></div>').attr('data-chip', k).append($('<span></span>').text(NAMES[k][0] + ' '), $('<b></b>').text(st[k] || NAMES[k][1] + hint), $('<u></u>'));
        c.on('hover:focus', function () {
          var sc = c.closest('.scroll')[0];
          if (sc && sc.Scroll) sc.Scroll.update(c[0], true);
        });
        c.on('hover:enter', function () { try { popup(k, c[0]); } catch (e) { fail(e); } });
        b.append(c);
      });
      return ks.length ? b : null;
    }

    comp.showResults = function () {
      orig.showResults.call(comp);
      if (broken) return;
      try {
        /* только тело списка: в шапке у Lampa своя прокрутка, туда нельзя */
        var body = comp.render().find('.explorer__files-body .scroll__body').first(), w = {};
        comp.render().find('.lg-tbar,.lg-tnote,.lg-pop').remove();
        if (!body.length) return;
        if ((st.s || st.v || st.q) && !body.find('.torrent-item').length) {
          body.find('.empty-filter').remove();
          body.addClass('torrent-list').append($('<div class="lg-tnote"></div>').append($('<div></div>').text('С такими фильтрами раздач нет'), $('<small></small>').text('Поменяй сезон, озвучку или качество')));
        }
        try { w = load('online_watched_last', {})[Lampa.Utils.hash(movie.number_of_seasons ? movie.original_name : movie.original_title)]; } catch (e) { }
        if (!w) body.find('.watched-history').remove();
        if (want && data.Results.length && !st.s && !data.Results.some(function (el) { return covers(el.lg, want); })) {
          body.prepend($('<div class="lg-tnote"></div>').append($('<div></div>').text('Сезон ' + want[0] + ', серия ' + want[1] + ': раздач пока нет'), $('<small></small>').text('Ниже другие серии и сезоны')));
        }
        var b = bar();
        if (b) body.prepend(b);
      } catch (e) { fail(e); }
    };

    /* вправо раскрывает похожие, влево сворачивает */
    function toggleGroup(open) {
      var el = comp.render().find('.torrent-item.focus')[0], d = el && el.lgEl, p = d && d.lg;
      if (!p || !p.key || (open ? !p.more || st.open[p.key] : !st.open[p.key])) return false;
      st.open[p.key] = open;
      var head = open ? d : data.Results.filter(function (x) { return x.lg && x.lg.key === p.key && !x.lg.child; })[0];
      rebuild(function () { return comp.render().find('.torrent-item').filter(function () { return this.lgEl === head; })[0]; });
      return true;
    }
    comp.start = function () {
      orig.start.call(comp);
      if (broken) return;
      try {
        var c = Lampa.Controller.enabled(), ct = c && c.controller;
        if (ct && c.name === 'content' && !ct.lamplight) {
          var r = ct.right, l = ct.left;
          ct.lamplight = true;
          ct.right = function () { if (broken || !toggleGroup(true)) r.apply(this, arguments); };
          ct.left = function () { if (broken || !toggleGroup(false)) l.apply(this, arguments); };
        }
        /* сначала на раздаче, а не на фильтрах */
        if (!focused && comp.render().find('.torrent-item').length) {
          focused = true;
          Lampa.Controller.collectionFocus(comp.render().find('.torrent-item')[0], comp.render());
        }
      } catch (e) { fail(e); }
    };

    /* в строке место на три: сначала твоя и оригинал */
    function shown(v) {
      return v.slice().sort(function (a, b) {
        function w(x) { return x === st.v ? 3 : voice.indexOf(x) >= 0 ? 2 : x === ORIG ? 1 : 0; }
        return w(b) - w(a);
      }).slice(0, 3);
    }
    function cell(cls, main, sub, subCls) {
      var c = $('<div></div>').addClass(cls).append($('<i></i>').text(main));
      if (sub) c.append($('<em></em>').text(sub).addClass(subCls || ''));
      return c;
    }
    this.render = function (el, item) {
      var p = el.lg;
      if (broken || !p) return;
      var g = $('<div class="lg-tr"></div>'), heavy = p.rate > HEAVY, sz = p.per || p.bytes;
      var label = p.tv ? epLabel(p) : p.type || 'Раздача', more = p.more ? (st.open[p.key] ? 'свернуть: влево' : similar(p.more) + ', вправо') : '';
      if (p.plain) g.addClass('lg-plain').append(cell('lg-t-ep', el.Title || ''));
      else g.append(cell('lg-t-ep', label, more), cell('lg-t-v', shown(p.v).join(', ') || 'озвучка не указана', own(p) ? 'твоя озвучка' : '', 'mine'));
      g.append(cell('lg-t-q', p.q || ''),
        cell('lg-t-s', sz ? num(sz / 1073741824, 1) + ' ГБ' + (p.tv && p.per && p.n > 1 ? '/сер.' : '') : '', p.rate ? '≈' + Math.max(1, Math.round(p.rate)) + ' Мбит/с' + (heavy ? ', тяжёлая' : '') : '', heavy ? 'warn' : ''),
        cell('lg-t-h', health(p.sd), 'раздают ' + p.sd, p.sd < 20 ? 'warn' : ''));
      if (p.best) g.append($('<div class="lg-why"></div>').text('Лучший выбор: ' + [want && covers(p, want) ? 'есть сезон ' + want[0] + ', серия ' + want[1] : '', own(p) ? 'озвучка как в прошлый раз' : '', p.sd >= 100 ? 'много раздающих' : '', p.q === '1080p' || p.q === '4K' ? p.q : '', heavy ? 'но тяжёлая' : ''].filter(Boolean).join(', ')));
      item.addClass('lg-tor').append(g);
      if (p.child) item.addClass('lg-child');
      if (p.best) item.addClass('lg-best');
      item[0].lgEl = el;
    };
    this.mine = function (el) { return !broken && !!el.lg && data.Results.indexOf(el) >= 0; };
    this.alive = function () { return !broken && document.body.contains(comp.render()[0]); };

    var card = comp.render().find('.explorer-card__body').first(), det = $('<div class="lg-tdet"></div>');
    comp.render().addClass('lg-ex');
    card.find('.explorer-card__descr').after(det);
    if (want) card.find('.explorer-card__genres').after($('<div class="lg-tdet lg-tnext"></div>').text((W.shows[movie.id] || U[movie.id] ? 'По Trakt дальше' : 'Остановка:') + ' сезон ' + want[0] + ', серия ' + want[1]));
    this.focus = function (node) {
      var el = node.lgEl, p = el && el.lg;
      if (broken || !p) return;
      det.empty();
      [['Полное название', el.Title], ['Размер целиком', p.bytes ? num(p.bytes / 1073741824, 1) + ' ГБ' : ''], ['Откуда', [el.Tracker, el.date].filter(Boolean).join(', ')]].forEach(function (x) {
        if (x[1]) det.append($('<small></small>').text(x[0]), $('<div></div>').text(x[1]));
      });
    };

    function saveVoice(list, exact) {
      var all = load('lamplight_voice', {}), fav;
      delete all[key(movie)];
      all[key(movie)] = list.slice(0, 4);
      Lampa.Storage.set('lamplight_voice', trim(all, 200));
      if (!exact) return;
      fav = load('lamplight_fav', {});
      fav[list[0]] = Math.min(50, (fav[list[0]] || 0) + 1);
      Lampa.Storage.set('lamplight_fav', trim(fav, 40));
    }
    this.remember = function (el) {
      if (!el.lg || !el.lg.v.length) return;
      if (st.v) return saveVoice([st.v]);
      var both = el.lg.v.filter(function (v) { return voice.indexOf(v) >= 0; });
      saveVoice(both.length ? both : el.lg.v);
    };
  }

  var torrents = null;
  function wrapParser() {
    var P = Lampa.Parser;
    if (!P || typeof P.get !== 'function' || P.lamplight) return;
    var get = P.get;
    P.lamplight = true;
    P.get = function (object, ok, fail) {
      return get.call(P, object, function (data) {
        try {
          if (on('lamplight_torrents') && window.innerWidth > 790 && object && object.component === 'torrents' && object.movie && object.movie.id && object.activity && object.activity.component && data && Array.isArray(data.Results)) torrents = new Torrents(object, data);
        } catch (err) { torrents = null; console.log('Lamplight torrents', err && err.stack || err); }
        ok(data);
      }, fail);
    };
    Lampa.Listener.follow('torrent', function (e) {
      if (!torrents || !e.element || !torrents.mine(e.element)) return;
      try {
        if (e.type === 'render') torrents.render(e.element, e.item);
        if (e.type === 'onenter') torrents.remember(e.element);
      } catch (err) { console.log('Lamplight torrents', err && err.stack || err); }
    });
    document.addEventListener('hover:focus', function (e) {
      if (torrents && e.target.classList && e.target.classList.contains('lg-tor')) torrents.focus(e.target);
    }, true);
  }

