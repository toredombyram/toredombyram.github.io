/* Runs before the first paint: the theme, the language, the hero's entrance. */
(function () {
  var html = document.documentElement;
  var site = window.SITE || {};
  var look = site.look || {};
  var store = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };

  /* theme: the visitor's own choice, else the owner's setting, else the phone's */
  var theme = (look.showThemeSwitch !== false && store('td-theme')) || look.theme || 'auto';
  if (theme === 'light' || theme === 'dark') html.setAttribute('data-theme', theme);

  /* the owner's accent colours */
  if (look.accentLight) html.style.setProperty('--accent-light', look.accentLight);
  if (look.accentDark) html.style.setProperty('--accent-dark', look.accentDark);

  /* language: the visitor's choice, else the phone's language (Kazakh, Russian or English); anyone else reads English */
  var lang = store('td-lang');
  if (lang !== 'kk' && lang !== 'ru' && lang !== 'en') {
    lang = null;
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length && !lang; i++) {
      var l = String(list[i]).toLowerCase();
      if (l.indexOf('kk') === 0 || l.indexOf('kz') === 0) lang = 'kk';
      else if (l.indexOf('ru') === 0) lang = 'ru';
      else if (l.indexOf('en') === 0) lang = 'en';
    }
    if (!lang) lang = 'en';
  }
  html.setAttribute('lang', lang);
  html.setAttribute('data-lang', lang);

  /* the hero's entrance (motion.js) */
  html.classList.add('m-enter');
  setTimeout(function () { html.classList.add('m-enter-done'); }, 700);
})();
