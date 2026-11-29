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
      ['lamplight_marks', 'Отметки на карточке', 'Статус, галочки у серий, кнопка «Посмотрел»', true],
      ['lamplight_torrents', 'Экран торрентов', 'Лучший выбор, озвучка, размер на серию. Выключи, если мешает', true]].forEach(function (p) {
      Lampa.SettingsApi.addParam({ component: C, param: { name: p[0], type: 'trigger', default: p[3] }, field: { name: p[1], description: p[2] } });
    });
    Lampa.SettingsApi.addParam({ component: C, param: { name: 'lamplight_rows_btn', type: 'button' }, field: { name: 'Ряды главного экрана', description: 'Скрыть, закрепить, поменять порядок' }, onChange: rowsMenu });
    Lampa.SettingsApi.addParam({
      component: C, param: { name: 'lamplight_trakt_btn', type: 'button' }, field: { name: 'Проверить Trakt', description: 'Что пришло и что нет' },
      onChange: function () {
        if (!trakt()) return say(traktWanted() ? 'Плагин Trakt.TV не найден' : 'В Trakt не выполнен вход');
        say('Проверяю Trakt');
        W.t = W.tried = 0;
        var withEps = function () { return Object.keys(W.shows).filter(function (id) { return Object.keys(W.shows[id].eps).length; }).length; };
        W.err = '';
        watchedAll(function () { say('Trakt: фильмов ' + Object.keys(W.movies).length + ', сериалов ' + Object.keys(W.shows).length + ' (с сериями ' + withEps() + '), дальше смотреть ' + Object.keys(U).length + (W.err ? '. ' + W.err : '')); });
      }
    });
    Lampa.SettingsApi.addParam({ component: C, param: { name: 'lamplight_reset_btn', type: 'button' }, field: { name: 'Вернуть скрытые фильмы' }, onChange: function () { Lampa.Storage.set('lamplight_hidden', {}); say('Вернутся после перезапуска'); } });
  }

