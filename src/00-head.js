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

