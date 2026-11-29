/* Lamplight: карточка фильма для Lampa на весь экран, без тяжёлых эффектов.
   Меняет только вид. Кнопки, навигация и обработчики остаются родными. */
(function () {
  'use strict';

  if (window.lamplight_ready) return;
  window.lamplight_ready = true;

  var MODES = { light: 'Лёгкие', full: 'Полные', off: 'Выключены' };
  var IDLE = 5000;       // через сколько бледнеет текст, режим «Полные»
  var WAIT = 1500;       // дольше не ждём кадр и логотип
  var logos = {}, logosLoaded = false, logosTimer; // кэш логотипов, переживает перезапуск
  var current = null;    // открытая карточка
  var home = null;       // главный экран
  var DELAY = 400;       // кадр на главной грузим, только если задержались на фильме

  var CSS = [
    /* кадр: родная картинка Lampa, но во весь экран и без маски */
    '.lg .full-start__background{left:0;top:-6em;width:100%;height:calc(100% + 6em);object-fit:cover;object-position:50% 20%;-webkit-mask-image:none;mask-image:none;opacity:0;transition:none;will-change:opacity,transform}',
    '.lg .full-start__background.loaded{opacity:1}',
    '.lg .full-start__background.loaded.dim{opacity:.35}',
    '.lg .lg-veil{position:absolute;left:0;top:-6em;width:100%;height:calc(100% + 6em);z-index:-1;pointer-events:none;background:linear-gradient(90deg,rgba(var(--lg),.94) 0,rgba(var(--lg),.72) 38%,rgba(var(--lg),0) 70%),linear-gradient(0deg,rgb(var(--lg)) 0,rgba(var(--lg),0) 40%),linear-gradient(180deg,rgba(var(--lg),.85) 0,rgba(var(--lg),0) 22%)}',
    /* кадр сразу при входе в карточку, пока Lampa грузит данные */
    '.lg-pre{position:absolute;left:0;top:-6em;width:100%;height:calc(100vh + 2em);z-index:-2;overflow:hidden;pointer-events:none;background:rgb(var(--lg,11,30,40))}',
    '.lg-pre img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;object-position:50% 20%}',
    '.lg-pre div{position:absolute;left:0;top:0;width:100%;height:100%;background:linear-gradient(90deg,rgba(var(--lg,11,30,40),.94) 0,rgba(var(--lg,11,30,40),.72) 38%,rgba(var(--lg,11,30,40),0) 70%),linear-gradient(0deg,rgb(var(--lg,11,30,40)) 0,rgba(var(--lg,11,30,40),0) 40%),linear-gradient(180deg,rgba(var(--lg,11,30,40),.85) 0,rgba(var(--lg,11,30,40),0) 22%)}',
    '.lg-prepared>.activity__loader{background:none}',
    '.lg .lg-dark{position:absolute;left:0;top:-6em;width:100%;height:calc(100% + 6em);z-index:-1;pointer-events:none;background:#04121a;opacity:0;will-change:opacity}',

    /* карточка */
    '.lg .full-start-new{min-height:calc(100vh - 11em);display:flex;align-items:flex-end;padding-bottom:2.5em}',
    '.lg .full-start-new__body{width:100%}',
    '.lg .full-start-new__left{display:none}',
    '.lg .full-start-new__right{max-width:48em}',
    '.lg .full-start-new__title{font-size:5.4em;font-weight:700;line-height:1;letter-spacing:-.012em;margin-bottom:.22em;-webkit-line-clamp:2;line-clamp:2}',
    '.lg .full-start-new__title.twolines{font-size:4em}',
    '.lg .lg-logo{display:block;max-width:26em;max-height:9em;margin-bottom:1.6em}',
    '.lg .full-start-new__tagline,.lg .full-start-new__reactions{display:none}',
    '.lg .full-start-new__head{display:inline-block;font-size:1.3em;margin:0 0 .7em}',
    '.lg .full-start-new__rate-line{margin-bottom:.9em}',
    '.lg .full-start-new__details{margin-bottom:.4em;font-size:1.2em;opacity:.8}',
    '.lg .lg-plot{font-size:1.35em;line-height:1.4;width:30em;max-width:100%;margin-bottom:1.3em;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
    '.lg .lg-until{font-size:1.15em;margin-top:1.1em;opacity:.75}',

    /* кнопки: подписи видны всегда, чтобы фокус не пересчитывал раскладку */
    '.lg .full-start-new__buttons{flex-wrap:wrap;margin-bottom:-.6em}',
    '.lg .full-start-new__buttons .full-start__button{position:relative;z-index:0;border-radius:.45em;margin-bottom:.6em;background-color:rgba(255,255,255,.13)}',
    '.lg .full-start-new__buttons .full-start__button:not(.focus) span{display:inline}',
    '.lg .full-start-new__buttons .full-start__button.focus{background-color:rgba(255,255,255,.13);color:#fff}',
    '.lg .full-start-new__buttons .full-start__button:not(.loading)::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;z-index:-1;border-radius:inherit;background:#ffdf9e;opacity:0}',
    '.lg:not(.lg-unlit) .full-start-new__buttons .full-start__button.focus{color:#1d1a10}',
    '.lg:not(.lg-unlit) .full-start-new__buttons .full-start__button.focus::after{opacity:1}',

    /* состояния */
    '.lg.lg-cold .lg-dark{opacity:1}',
    '.lg.lg-hold .full-start-new__right{opacity:0}',
    '.lg.lg-idle .full-start-new__right,.lg.lg-idle .lg-veil{opacity:.35}',

    /* Лёгкие: только прозрачность */
    '.lg.lg-m-light .lg-dark,.lg.lg-m-full .lg-dark{transition:opacity .3s ease-out}',
    '.lg.lg-m-light .full-start-new__right,.lg.lg-m-full .full-start-new__right,.lg.lg-m-full .lg-veil{transition:opacity .25s ease-out}',
    '.lg.lg-m-light .full-start__background,.lg.lg-m-full .full-start__background{transition:opacity .25s ease-out}',
    '.lg.lg-m-light .full-start__button::after,.lg.lg-m-full .full-start__button::after{transition:opacity .12s}',
    /* Полные: плюс сдвиг и увеличение */
    '.lg.lg-m-full .full-start__background{transition:opacity .25s ease-out,transform .3s ease-out}',
    '.lg.lg-m-full .full-start__background.dim{transform:translate3d(0,-3%,0)}',
    '.lg.lg-m-full .full-start-new__buttons .full-start__button{transition:transform .12s ease-out}',
    '.lg.lg-m-full .full-start-new__buttons .full-start__button.focus{transform:scale(1.05)}',

    /* главный экран */
    '.lgh .lgh-bg{position:absolute;left:0;top:-4em;width:100%;height:100vh;z-index:-1;overflow:hidden;pointer-events:none;background:rgb(var(--lg))}',
    '.lgh .lgh-bg img{position:absolute;right:0;top:0;width:78%;height:78%;object-fit:cover;object-position:50% 20%;opacity:0;will-change:opacity}',
    '.lgh .lgh-bg img.on{opacity:1}',
    '.lgh .lgh-bg div{position:absolute;left:0;top:0;width:100%;height:100%;background:linear-gradient(90deg,rgb(var(--lg)) 22%,rgba(var(--lg),.72) 42%,rgba(var(--lg),0) 72%),linear-gradient(0deg,rgb(var(--lg)) 22%,rgba(var(--lg),.88) 40%,rgba(var(--lg),0) 66%),linear-gradient(180deg,rgba(var(--lg),.85) 0,rgba(var(--lg),0) 18%)}',
    '.lgh .lgh-hero{height:18em;padding:0 1.5em;display:flex;flex-direction:column;justify-content:flex-end}',
    '.lgh .lgh-name{font-size:3.8em;font-weight:700;line-height:1.05;letter-spacing:-.01em;max-width:13em;max-height:2.1em;overflow:hidden}',
    '.lgh .lgh-name img{display:block;max-width:6.4em;max-height:2.1em}',
    '.lgh .lgh-facts{font-size:1.25em;margin-top:.6em;min-height:1.3em;opacity:.75}',
    '.lgh .lgh-plot{font-size:1.25em;line-height:1.35;margin-top:.35em;width:32em;max-width:100%;height:2.7em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '.lgh .scroll--mask.lgh-scroll{-webkit-mask-image:none;mask-image:none}',
    '.lgh .lgh-scroll>.scroll__content{padding:1em 0}',
    '.lgh .items-line{padding-bottom:1.6em}',
    '.lgh .items-line__head{margin-bottom:.8em}',
    '.lgh .items-line--type-cards{min-height:20em}',
    '.lgh .card:not(.card--wide):not(.card--collection){width:11em}',
    '.lgh .card:not(.card--wide):not(.card--collection)>.card__title,.lgh .card:not(.card--wide):not(.card--collection)>.card__age{display:none}',
    '.lgh .card.focus .card__view::after,.lgh .card-episode.focus .full-episode::after,.lgh .full-episode.focus::after{border-color:#ffdf9e}',
    '.lgh-acts{display:flex;margin-top:.4375em;height:3.375em;align-items:center;white-space:nowrap}',
    '.lgh-act{position:relative;z-index:0;padding:.55em .95em;margin-right:.6em;border-radius:.45em;font-size:1.15em;background:rgba(255,255,255,.13);flex-shrink:0}',
    '.lgh-act::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;z-index:-1;border-radius:inherit;background:#ffdf9e;opacity:0}',
    '.lgh-act.focus{color:#1d1a10}',
    '.lgh-act.focus::after{opacity:1}',
    '.lgh.lg-m-light .lgh-act::after,.lgh.lg-m-full .lgh-act::after{transition:opacity .12s}',
    '.lg .lg-state{display:flex;align-items:center;font-size:1.15em;color:#ffdf9e;white-space:nowrap}',
    '.lg .lg-sbar{width:6em;height:.35em;margin-left:.8em;border-radius:.2em;background:rgba(255,255,255,.2);overflow:hidden}',
    '.lg .lg-sbar i,.lg .lg-ebar i{display:block;height:100%;background:#fff}',
    '.lg.lg-has-state .full-start-new__details.trakt{display:none}',
    '.lg .lg-ep .full-episode__viewed{display:none!important}',
    '.lg .lg-ep-seen:not(.focus) .full-episode__img{opacity:.45}',
    '.lg .lg-check{position:absolute;right:.6em;top:.6em;width:1.7em;height:1.7em;line-height:1.7em;text-align:center;border-radius:50%;background:#ffdf9e;color:#1d1a10;font-weight:700;z-index:2}',
    '.lg .lg-ebar{position:absolute;left:.8em;right:.8em;bottom:.8em;height:.4em;border-radius:.2em;background:rgba(0,0,0,.6);overflow:hidden;z-index:2}',
    '.lg .full-episode.focus::after{border-color:#ffdf9e}',
    '.lg .items-line__head.lg-acting .items-line__title{display:none}',
    '.lg .items-line__head .lgh-acts{margin:0;height:2.2em}',
    /* нижний ряд тоже встаёт под блок, обрезка соседнего не видно */
    '.lgh .lgh-scroll>.scroll__content>.scroll__body{padding-bottom:8em}',
    '.lgh .card.lg-picked .card__view::after{content:"";position:absolute;top:-.5em;left:-.5em;right:-.5em;bottom:-.5em;border:.3em solid rgba(255,223,158,.45);border-radius:1.4em;pointer-events:none}',
    '.lgh .card__quality{display:none}',
    /* загрузка постера: тёмная плитка с названием, постер проявляется */
    '.lgh .card__view[data-lg]::before{content:attr(data-lg);position:absolute;left:0;top:0;right:0;bottom:0;padding:1em;border-radius:1em;background:rgba(255,255,255,.07);color:rgba(255,255,255,.45);font-size:1.15em;line-height:1.25;display:flex;align-items:flex-end;overflow:hidden}',
    '.lgh .card__view[data-lg] .card__img{opacity:0}',
    '.lgh .card__view[data-lg] .card__img.lg-in{opacity:1}',
    '.lgh.lg-m-light .card__img,.lgh.lg-m-full .card__img{transition:opacity .25s ease-out}',
    '.lgh .lg-bar{position:absolute;left:.7em;right:.7em;bottom:.7em;height:.4em;border-radius:.2em;background:rgba(0,0,0,.6);overflow:hidden;z-index:2}',
    '.lgh .lg-started .card__vote{display:none}',
    '.lgh .lg-bar i{display:block;height:100%;background:#fff}',
    '.lgh .lg-q{position:absolute;right:.6em;top:.6em;padding:.2em .5em;border-radius:.35em;font-size:.95em;font-weight:700;line-height:1.2;background:rgba(0,0,0,.72);color:#fff;z-index:2}',
    '.lgh .lg-q.bad{background:#b3392c}',
    '.lgh .card.lg-seen:not(.focus) .card__view[data-lg] .card__img.lg-in{opacity:.4}',
    '.lgh .card.lg-gone{opacity:.25}',
    '.lgh.lg-m-light .lgh-bg img,.lgh.lg-m-full .lgh-bg img{transition:opacity .35s ease-out}',
    '.lgh.lg-m-full .card .card__view{transition:transform .12s ease-out}',
    '.lgh.lg-m-full .card.focus .card__view{transform:scale(1.04)}'
  ].join('\n');

  function mode() {
    var m = Lampa.Storage.get('lamplight_mode', 'light');
    return MODES[m] ? m : 'light';
  }

  function on(name, def) {
    var v = Lampa.Storage.get(name, def === undefined ? true : def);
    return v === true || v === 'true';
  }

  function clock(ms) {
    var d = new Date(ms), h = d.getHours(), m = d.getMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /* Тёмный оттенок кадра: картинка 300 px сжимается до 8×8, берём среднее */
  var tints = {};
  function tint(path, done) {
    if (tints[path]) return done(tints[path]);
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      try {
        var c = document.createElement('canvas'), x = c.getContext('2d'), r = 0, g = 0, b = 0, i, d, max;
        c.width = c.height = 8;
        x.drawImage(img, 0, 0, 8, 8);
        d = x.getImageData(0, 0, 8, 8).data;
        for (i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        max = Math.max(r, g, b) || 1;
        var k = 52 / max; // самый яркий канал не светлее 52, чтобы белый текст читался
        tints[path] = Math.round(r * k) + ',' + Math.round(g * k) + ',' + Math.round(b * k);
        trim(tints, 40);
        done(tints[path]);
      } catch (e) { /* прокси без CORS: остаётся цвет по умолчанию */ }
    };
    img.src = Lampa.TMDB.image('t/p/w300' + path);
  }

  function logo(movie, done) {
    var id = (movie.name ? 'tv/' : 'movie/') + movie.id;
    if (!on('lamplight_logo') || (movie.source && movie.source !== 'tmdb' && movie.source !== 'cub')) return done('');
    if (!logosLoaded) { logosLoaded = true; logos = load('lamplight_logos', {}); }
    if (id in logos) return done(logos[id] ? Lampa.TMDB.image(logos[id]) : '');

    var lang = Lampa.Storage.get('language', 'ru'), net = new Lampa.Reguest();
    net.timeout(4000);
    net.silent(Lampa.TMDB.api(id + '/images?api_key=' + Lampa.TMDB.key() + '&include_image_language=' + lang + ',en'), function (json) {
      var list = (json && json.logos) || [];
      function pick(l) { return list.filter(function (a) { return a.iso_639_1 === l; })[0]; }
      var best = pick(lang) || pick('en');
      logos[id] = best ? 't/p/w500' + best.file_path.replace(/\.svg$/, '.png') : '';
      trim(logos, 300);
      clearTimeout(logosTimer);
      logosTimer = setTimeout(function () { Lampa.Storage.set('lamplight_logos', logos); }, 3000);
      done(logos[id] ? Lampa.TMDB.image(logos[id]) : '');
    }, function () { done(''); });
  }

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
  var W = { t: 0, movies: {}, shows: {} }, wWait = null;
  function watchedAll(done) {
    var api = trakt();
    if (!api || typeof api.get !== 'function') return done(null);
    if (W.t && Date.now() - W.t < 3e5) return done(W);
    if (wWait) { wWait.push(done); return; }
    wWait = [done];
    within(8000, Promise.all([call(function () { return api.get('/sync/watched/movies'); }), call(function () { return api.get('/sync/watched/shows?extended=full'); })])).then(function (r) {
      if (r && Array.isArray(r[0]) && Array.isArray(r[1])) {
        var movies = {}, shows = {};
        r[0].forEach(function (m) { if (m.movie && m.movie.ids && m.movie.ids.tmdb) movies[m.movie.ids.tmdb] = m.last_watched_at || 1; });
        r[1].forEach(function (w) {
          var sh = w.show;
          if (!sh || !sh.ids || !sh.ids.tmdb) return;
          var o = { aired: +sh.aired_episodes || 0, eps: {} };
          (w.seasons || []).forEach(function (se) {
            if (se.number > 0) o.eps[se.number] = (se.episodes || []).map(function (ep) { return ep.number; }); // спецвыпуски не считаем
          });
          shows[sh.ids.tmdb] = o;
        });
        W = { t: Date.now(), movies: movies, shows: shows };
      }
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
            out['tv/' + id] = w.shows[id].aired > 0 && st.n >= w.shows[id].aired ? true : st.last;
          });
        }
        ok(out);
      });
    });
  }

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
    if (o) {
      var st = showStat(o), total = Math.max(o.aired || 0, 0);
      if (!st.n) return null;
      if (total && st.n >= total) return { text: '✓ Просмотрено всё вышедшее', done: true };
      var n = nextEpisode(m, o, st.last);
      return { text: 'Просмотрено ' + st.n + (total ? ' из ' + total : '') + (n ? ', дальше сезон ' + n[0] + ', серия ' + n[1] : ''), part: total ? 100 * st.n / total : 0, next: n };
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
    waitTrakt(function () { watchedAll(function (w) { if (w && alive()) drawState(root, m); }); });
  }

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
    waitTrakt(function () { watchedAll(function (w) { if (!w || !document.body.contains(line.render(true))) return; paint(); goNext(); }); });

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

  /* ---------- запоминание места ---------- */
  var placeTimer, restored = false;
  function remember(el, d) {
    if (!on('lamplight_keep')) return;
    var row = $(el).closest('.items-line').find('.items-line__title').text();
    clearTimeout(placeTimer);
    placeTimer = setTimeout(function () { Lampa.Storage.set('lamplight_spot', { row: row, id: d.id, type: kind(d) }); }, 1200);
  }
  function restorePlace() {
    if (restored) return;
    restored = true;
    if (!home || !on('lamplight_keep')) return;
    try {
      var p = load('lamplight_spot', {}), act = Lampa.Activity.active();
      if (!p.id || !act || act.component !== 'main') return;
      var comp = act.activity.component, ctrl = Lampa.Controller.enabled().name;
      if (!comp || !comp.items || ['items_line', 'content'].indexOf(ctrl) < 0) return;
      for (var i = 0; i < comp.items.length; i++) {
        var line = comp.items[i], res = (line.data && line.data.results) || [];
        if (!line.items || rowName(line.data).trim() !== String(p.row).trim()) continue;
        for (var j = 0; j < res.length; j++) if (res[j].id === p.id && kind(res[j]) === p.type) {
          line.active = j;
          if (j >= line.items.length) line.emit('scroll');
          var card = line.items.filter(function (c) { return c.data && c.data.id === p.id; })[0];
          if (!card) return;
          line.last = card.render(true);
          comp.active = i;
          line.toggle();
          return;
        }
      }
    } catch (e) { console.log('Lamplight', e && e.stack || e); }
  }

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

  function settings() {
    var C = 'lamplight';
    Lampa.SettingsApi.addComponent({
      component: C,
      name: 'Lamplight',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.5.4.5 1.1.5 1.6h6c0-.5 0-1.2.5-1.6A6 6 0 0 0 12 3Z"/></svg>'
    });
    Lampa.SettingsApi.addParam({
      component: C,
      param: { name: 'lamplight_mode', type: 'select', values: MODES, default: 'light' },
      field: { name: 'Анимации', description: 'Если карточка тормозит, выбери «Лёгкие» или «Выключены»' },
      onChange: function () { if (current && current.alive()) { current.applyMode(); current.finish(); } if (home) home.applyMode(); }
    });
    Lampa.SettingsApi.addParam({
      component: C,
      param: { name: 'lamplight_home', type: 'trigger', default: true },
      field: { name: 'Главный экран', description: 'Кадр и описание над рядами. Вступит в силу после перезапуска' }
    });
    Lampa.SettingsApi.addParam({
      component: C,
      param: { name: 'lamplight_logo', type: 'trigger', default: true },
      field: { name: 'Логотип вместо названия', description: 'Загружается из TMDB' }
    });
    Lampa.SettingsApi.addParam({
      component: C,
      param: { name: 'lamplight_tint', type: 'trigger', default: true },
      field: { name: 'Цвет из кадра', description: 'Фон под текстом подстраивается под фильм' }
    });
    [['lamplight_continue', 'Ряд «Продолжить просмотр»', 'Из истории Lampa и Trakt', true],
      ['lamplight_trakt', 'Брать списки из Trakt', 'Если установлен плагин Trakt.TV и выполнен вход', true],
      ['lamplight_keep', 'Запоминать место', 'После перезапуска открыть тот же фильм', true],
      ['lamplight_menu', 'Быстрые действия', 'По долгому нажатию OK на главной', true],
      ['lamplight_nocam', 'Скрывать экранки', 'TS, CAM и похожие', false],
      ['lamplight_seen', 'Приглушать просмотренное', '', true],
      ['lamplight_marks', 'Отметки на карточке', 'Статус, галочки у серий, кнопка «Посмотрел»', true]].forEach(function (p) {
      Lampa.SettingsApi.addParam({ component: C, param: { name: p[0], type: 'trigger', default: p[3] }, field: { name: p[1], description: p[2] } });
    });
    Lampa.SettingsApi.addParam({ component: C, param: { name: 'lamplight_rows_btn', type: 'button' }, field: { name: 'Ряды главного экрана', description: 'Скрыть, закрепить, поменять порядок' }, onChange: rowsMenu });
    Lampa.SettingsApi.addParam({ component: C, param: { name: 'lamplight_reset_btn', type: 'button' }, field: { name: 'Вернуть скрытые фильмы' }, onChange: function () { Lampa.Storage.set('lamplight_hidden', {}); say('Вернутся после перезапуска'); } });
  }

  function start() {
    $('<style id="lamplight-css"></style>').text(CSS).appendTo('head');
    settings();
    addRows();
    wrapMain();

    Lampa.Listener.follow('full', function (e) {
      if (e.type === 'build' && e.name === 'episodes' && window.innerWidth > 790) {
        try { episodes(e.item, e.props.get('movie')); } catch (err) { console.log('Lamplight', err && err.stack || err); }
      }
      if (e.type !== 'complite' || window.innerWidth <= 790) return;
      var body = e.body && e.body.length ? e.body : null, movie = e.data && e.data.movie;
      if (!body || !movie || !body.find('.full-start-new').length || body.hasClass('lg')) return;
      if (current) current.destroy();
      try {
        current = new Card(body, movie, e.link);
      } catch (err) {
        /* при любой ошибке остаётся родная карточка */
        body.removeClass('lg lg-cold lg-hold lg-unlit');
        console.log('Lamplight', err && err.stack || err);
      }
    });

    Lampa.Listener.follow('activity', function (e) {
      if (e.type === 'create' || e.type === 'archive') openHome(e.object);
      if (e.type === 'create' && e.component === 'full') prepare(e.object);
      if (e.type === 'create' && home && e.component !== 'main') home.sleep();
      if (e.type === 'destroy' && current && !current.alive()) { current.destroy(); current = null; episodeLine = null; }
      if (e.type === 'destroy' && home && e.object && e.object.activity && home.slide === e.object.activity.render(true)) { home.destroy(); home = null; }
    });
    /* событие не всплывает, поэтому ловим на погружении */
    document.addEventListener('hover:focus', function (e) {
      if (home && home.owns(e.target)) home.focus(e.target);
    }, true);
    document.addEventListener('visible', function (e) { if (home && home.owns(e.target)) decorate(e.target); }, true);
    /* load не всплывает, ловим на погружении */
    document.addEventListener('load', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('card__img')) posterReady(t);
    }, true);
    document.addEventListener('hover:long', longPress, true);
    if (Lampa.Activity && Lampa.Activity.active) openHome(Lampa.Activity.active());

    document.addEventListener('keydown', function () {
      if (!current) return;
      if (current.alive()) current.key();
      else { current.destroy(); current = null; }
    }, true);
  }

  if (window.appready) start();
  else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') start(); });
})();
