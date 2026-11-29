  function posterReady(img) {
    if (img.complete && img.naturalWidth && !/img_load/.test(img.src)) img.classList.add('lg-in');
  }

  /* полоска прогресса и пометка «смотрел» */
  function decorate(el) {
    var d = el.card_data;
    if (!d || !d.id || el.lamplight) return;
    el.lamplight = true;
    var view = el.querySelector('.card__view'), poster = el.querySelector('.card__img');
    if (view && poster) {
      view.setAttribute('data-lg', d.title || d.name || '');
      posterReady(poster);
    }
    if (d.lg_progress > 0) el.classList.add('lg-started');
    if (d.lg_progress > 0) $(el).find('.card__view').first().append('<div class="lg-bar"><i style="width:' + Math.min(100, Math.round(d.lg_progress)) + '%"></i></div>');
    /* плашка только там, где она что-то решает: 4K и экранки */
    var q = quality(d), uhd = /4K|2160|UHD/.test(q), bad = camrip(d);
    if (uhd || bad) $(el).find('.card__view').first().append('<div class="lg-q' + (bad ? ' bad' : '') + '">' + (uhd ? '4K' : 'Экранка') + '</div>');
    if (on('lamplight_seen') && seen(d)) el.classList.add('lg-seen');
  }

  /* Главный экран: сверху кадр и описание, снизу родные ряды Lampa */
  function Home(slide) {
    var firstTitle = true;
    var self = this, timer, token = 0, front = 0, shown = '';
    var scroll = slide.querySelector('.scroll--mask'), body = scroll && scroll.parentNode;
    if (!scroll || !scroll.Scroll) throw new Error('нет прокрутки главной');

    slide.classList.add('lgh');
    slide.style.setProperty('--lg', '11,30,40');
    scroll.classList.add('lgh-scroll');

    var bg = $('<div class="lgh-bg"><img><img><div></div></div>')[0];
    var hero = $('<div class="lgh-hero"><div class="lgh-name"></div><div class="lgh-facts"></div><div class="lgh-plot"></div></div>')[0];
    var imgs = bg.querySelectorAll('img');
    body.insertBefore(hero, scroll);
    body.insertBefore(bg, hero);

    /* родной механизм Lampa: высота рядов уменьшается на высоту блока */
    scroll.Scroll.minus(hero);
    Lampa.Layer.update(slide);

    this.alive = function () { return document.body.contains(slide); };
    this.owns = function (el) { return slide.contains(el); };
    this.slide = slide;

    this.applyMode = function () {
      for (var m in MODES) slide.classList[m === mode() ? 'add' : 'remove']('lg-m-' + m);
    };
    this.applyMode();

    function drop(img) { img.classList.remove('on'); img.removeAttribute('src'); }

    var loading = null, sleepTimer;
    function frame(path, my) {
      if (path === shown) return;
      var next = imgs[1 - front], old = imgs[front];
      if (!path) { shown = ''; loading = null; drop(next); drop(old); return; }
      loading = next;
      /* кадр больше не нужен: отпускаем сразу */
      function stale() {
        if (my === token) return false;
        if (loading === next) { loading = null; if (!next.classList.contains('on')) next.removeAttribute('src'); }
        return true;
      }
      next.onload = function () {
        if (stale()) return;
        function swap() {
          if (stale() || loading !== next) return;
          loading = null;
          shown = path;
          next.classList.add('on');
          old.classList.remove('on');
          front = 1 - front;
          /* старый кадр не держим в памяти, даже если уже листают дальше */
          setTimeout(function () { if (loading !== old && !old.classList.contains('on')) old.removeAttribute('src'); }, 600);
        }
        if (next.decode) next.decode().then(swap, swap); else swap();
      };
      next.onerror = function () { if (loading === next) { loading = null; next.removeAttribute('src'); } };
      next.src = Lampa.TMDB.image('t/p/w780' + path);
      if (on('lamplight_tint')) tint(path, function (rgb) { if (my === token) slide.style.setProperty('--lg', rgb); });
    }

    /* ушли в карточку: кадры главной не нужны, после возврата загрузятся снова */
    this.sleep = function () {
      clearTimeout(sleepTimer);
      sleepTimer = setTimeout(function () {
        token++;
        clearTimeout(timer);
        shown = '';
        loading = null;
        drop(imgs[0]);
        drop(imgs[1]);
      }, 700);
    };

    /* Строка действий на месте описания */
    var bar = null, picked = null;
    function closeBar() {
      if (!bar) return;
      $(bar).remove();
      bar = null;
      hero.children[2].style.display = '';
      if (picked) picked.classList.remove('lg-picked');
      picked = null;
    }
    this.actions = function (el, back, items, done) {
      closeBar();
      picked = el;
      el.classList.add('lg-picked');
      hero.children[2].style.display = 'none';
      bar = $('<div class="lgh-acts"></div>')[0];
      var mine = bar, last = null;
      function exit() {
        if (bar !== mine) return;
        closeBar();
        Lampa.Controller.toggle(back);
      }
      items.forEach(function (it) {
        $('<div class="lgh-act selector"></div>').text(it.title)
          .on('hover:focus', function () { last = this; })
          .on('hover:enter', function () {
            if (it.busy) return;
            it.busy = true;
            exit();
            done(it);
          }).appendTo(bar);
      });
      hero.appendChild(bar);
      Lampa.Controller.add('lamplight_acts', {
        toggle: function () {
          Lampa.Controller.collectionSet(bar || mine);
          Lampa.Controller.collectionFocus(last || false, bar || mine);
        },
        left: function () { if (window.Navigator && Navigator.canmove && Navigator.canmove('left')) Navigator.move('left'); },
        right: function () { if (window.Navigator && Navigator.canmove && Navigator.canmove('right')) Navigator.move('right'); },
        up: exit,
        down: exit,
        back: exit
      });
      Lampa.Controller.toggle('lamplight_acts');
    };

    this.focus = function (el) {
      if (hero.contains(el)) return; // кнопки действий
      clearTimeout(sleepTimer);
      closeBar();
      var d = el.card_data, my = ++token, name = hero.children[0];
      clearTimeout(timer);
      if (!d || !d.id) {
        name.style.visibility = '';
        /* эпизоды и прочее: берём подписи с самой карточки */
        var box = $(el), line = box.closest('.items-line').find('.items-line__title').text();
        var label = box.find('.card__title').first().text(), ep = box.find('.full-episode__name').first().text(), date = box.find('.full-episode__date').first().text();
        name.textContent = label && label !== ep ? label : line || '';
        hero.children[1].textContent = [ep, date].filter(Boolean).join(', ');
        hero.children[2].textContent = '';
        timer = setTimeout(function () { if (my === token) frame('', my); }, DELAY);
        return;
      }
      decorate(el);
      remember(el, d);
      facts(d);
      title(d, my);
      timer = setTimeout(function () {
        if (my !== token || !self.alive()) return;
        function show() { frame(d.backdrop_path || '', my); }
        if ((!d.backdrop_path || !d.overview) && fromTmdb(d)) meta(d, function (m) {
          if (my !== token) return;
          if (m) { d.backdrop_path = d.backdrop_path || m.backdrop_path; d.overview = d.overview || m.overview; facts(d); }
          show();
        });
        else show();
        around(el);
      }, DELAY);
    };

    function facts(d) {
      var year = String(d.release_date || d.first_air_date || '').slice(0, 4), rate = parseFloat(d.vote_average) || 0, q = quality(d);
      hero.children[1].textContent = [year, kind(d) === 'tv' ? 'сериал' : '', rate ? 'TMDB ' + Math.min(rate, 10).toFixed(1) : '', q ? 'качество ' + q : '', d.lg_note || '', !d.lg_note && d.lg_progress ? 'просмотрено ' + Math.round(d.lg_progress) + '%' : ''].filter(Boolean).join(', ');
      hero.children[2].textContent = d.overview || '';
    }

    /* Логотип показываем сразу или не показываем совсем: подмены на глазах нет */
    function title(d, my) {
      var name = hero.children[0], text = d.title || d.name || '', decided = false, id = key(d), wait = firstTitle ? 1500 : 250; // при запуске ждём дольше
      firstTitle = false;
      function put(img) {
        if (decided || my !== token) return;
        decided = true;
        name.style.visibility = '';
        name.textContent = '';
        if (img) { img.alt = text; name.appendChild(img); } else name.textContent = text;
      }
      if (id in logoImgs) {
        /* недавно показанный логотип вытесняется последним */
        var known = logoImgs[id];
        delete logoImgs[id];
        logoImgs[id] = known;
        return put(known);
      }
      name.textContent = text;
      if (!on('lamplight_logo')) return put(false);
      name.style.visibility = 'hidden';
      preloadLogo(d, put);
      setTimeout(function () { put(false); }, wait);
    }

    /* логотипы соседей грузим заранее */
    function around(el) {
      var cards = [].slice.call((el.parentNode || slide).children), i = cards.indexOf(el);
      [1, -1, 2, 3, -2].forEach(function (n) { var c = cards[i + n]; if (c && c.card_data && c.card_data.id) preloadLogo(c.card_data); });
      var line = $(el).closest('.items-line');
      [line.next(), line.prev()].forEach(function (l) { var c = l.find('.card')[0]; if (c && c.card_data && c.card_data.id) preloadLogo(c.card_data); });
    }

    this.destroy = function () {
      clearTimeout(timer);
      token++;
      closeBar();
      clearTimeout(sleepTimer);
      drop(imgs[0]);
      drop(imgs[1]);
      slide.classList.remove('lgh');
      scroll.classList.remove('lgh-scroll');
      if (hero.parentNode) hero.parentNode.removeChild(hero);
      if (bg.parentNode) bg.parentNode.removeChild(bg);
      scroll.Scroll.minus();
    };
  }

  function openHome(object) {
    if (!object || object.component !== 'main' || !object.activity || window.innerWidth <= 790 || !on('lamplight_home')) return;
    var slide = object.activity.render(true);
    if (home && home.slide === slide) return;
    try {
      if (home) home.destroy();
      home = null;
      home = new Home(slide);
    } catch (err) {
      /* при ошибке остаётся обычный главный экран */
      slide.classList.remove('lgh');
      console.log('Lamplight', err && err.stack || err);
    }
  }

