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

