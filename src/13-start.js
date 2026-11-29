  function start() {
    $('<style id="lamplight-css"></style>').text(CSS).appendTo('head');
    settings();
    addRows();
    wrapMain();
    wrapParser();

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
