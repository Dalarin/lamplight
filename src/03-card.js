  function prepare(object) {
    var d = object && object.card, slide;
    if (!d || !d.backdrop_path || d.adult || window.innerWidth <= 790 || !object.activity || Lampa.Storage.field('light_version') === true) return;
    slide = object.activity.render(true);
    if (!slide || slide.querySelector('.lg-pre')) return;
    var el = $('<div class="lg-pre"><img><div></div></div>')[0];
    if (on('lamplight_tint')) tint(d.backdrop_path, function (rgb) { slide.style.setProperty('--lg', rgb); });
    /* этот же размер только что показывала главная, он уже в кэше */
    el.firstChild.src = Lampa.TMDB.image('t/p/w780' + d.backdrop_path);
    slide.insertBefore(el, slide.firstChild);
    slide.classList.add('lg-prepared');
    setTimeout(function () { unprepare(slide); }, 12000); // данные так и не пришли
  }
  function unprepare(slide) {
    var el = slide && slide.querySelector('.lg-pre');
    if (el) { el.firstChild.removeAttribute('src'); el.parentNode.removeChild(el); }
    if (slide) slide.classList.remove('lg-prepared');
  }

  function Card(body, movie, link) {
    var self = this, timers = [], opened = false, idleTimer, root = body[0];
    var right = body.find('.full-start-new__right');

    this.alive = function () { return document.body.contains(root); };
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function cls(add, name) { root.classList[add ? 'add' : 'remove'](name); }

    this.applyMode = function () {
      for (var m in MODES) cls(m === mode(), 'lg-m-' + m);
      cls(false, 'lg-idle');
    };

    /* Показать всё сразу */
    this.finish = function () {
      timers.forEach(clearTimeout);
      timers = [];
      opened = true;
      ['lg-cold', 'lg-hold', 'lg-unlit'].forEach(function (c) { cls(false, c); });
    };

    /* Кадр, потом текст, последней загорается кнопка */
    this.open = function () {
      if (opened) return;
      opened = true;
      if (mode() === 'off') return self.finish();
      var gap = mode() === 'full' ? 250 : 120;
      (pre ? ['lg-hold', 'lg-unlit'] : ['lg-cold', 'lg-hold', 'lg-unlit']).forEach(function (c, i, all) {
        later(function () { cls(false, c); if (i === all.length - 1) self.wake(); }, (pre ? 0 : 30) + gap * i);
      });
    };

    this.wake = function () {
      clearTimeout(idleTimer);
      cls(false, 'lg-idle');
      if (mode() !== 'full' || !opened) return;
      idleTimer = setTimeout(function () {
        var c = Lampa.Controller.enabled();
        if (self.alive() && c && c.name === 'full_start') cls(true, 'lg-idle');
      }, IDLE);
    };

    this.key = function () {
      if (!opened || timers.length) self.finish();
      self.wake();
    };

    this.destroy = function () {
      timers.forEach(clearTimeout);
      clearTimeout(idleTimer);
    };

    /* Разметка */
    /* кадр уже на экране: не затемняем, ждём только текст */
    var slide = body.closest('.activity')[0], pre = !!(slide && slide.querySelector('.lg-pre'));
    root.classList.add('lg', 'lg-hold', 'lg-unlit');
    if (!pre) root.classList.add('lg-cold');
    root.style.setProperty('--lg', tints[movie.backdrop_path] || '11,30,40');
    this.applyMode();

    var bg = body.find('.full-start__background');
    $('<div class="lg-veil"></div><div class="lg-dark"></div>').prependTo(body);
    bg.prependTo(body);

    if (movie.overview) $('<div class="lg-plot"></div>').text(movie.overview).insertBefore(right.find('.full-start-new__buttons'));
    if (movie.runtime > 0 && !movie.name) {
      $('<div class="lg-until"></div>').text('Если включить сейчас, закончится в ' + clock(Date.now() + movie.runtime * 60000)).appendTo(right);
    }
    if (movie.backdrop_path && on('lamplight_tint')) {
      tint(movie.backdrop_path, function (rgb) { if (self.alive()) root.style.setProperty('--lg', rgb); });
    }

    cardMarks(body, movie, link, self.alive);

    /* Ждём кадр и логотип, но не дольше WAIT */
    var left = 2, wait = pre ? 350 : WAIT;
    function ready() { if (--left === 0) self.open(); }

    if (pre) {
      ready();
      /* большой кадр встал на место: маленький отпускаем */
      if (bg.length) bg.one('load', function () { setTimeout(function () { unprepare(slide); }, 600); });
      else unprepare(slide); // Lampa кадр не показывает, значит, и мы нет
    }
    else if (!bg.length || bg.hasClass('loaded') || (bg[0].complete && bg[0].naturalWidth)) ready();
    else bg.one('load error', ready);

    logo(movie, function (src) {
      if (!src) return ready();
      var img = new Image(), title = right.find('.full-start-new__title');
      img.className = 'lg-logo';
      img.alt = movie.title || movie.name || '';
      img.onload = function () {
        /* после открытия не подменяем, чтобы заголовок не прыгал */
        if (self.alive() && !opened) title.hide().before(img);
        ready();
      };
      img.onerror = ready;
      img.src = src;
    });

    later(this.open, wait);
  }

