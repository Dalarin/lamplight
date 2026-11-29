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

