/* Texts live in content/texts.json (edited in the admin panel); the build writes them to js/texts.js as window.I18N. */
/* Puts the language into the page. Runs at once (this file sits at the end of <body>, so there is no flash),
   and again when the visitor switches. Text only: textContent, never HTML. */
window.applyLang = function (lang) {
  var dict = window.I18N[lang] || window.I18N.kk;
  var html = document.documentElement;
  html.setAttribute('lang', lang);
  html.setAttribute('data-lang', lang);
  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    var v = dict[el.getAttribute('data-i18n')];
    if (v === undefined) return;
    el.textContent = v;
    if (el.hasAttribute('hidden') && v) el.removeAttribute('hidden');
    if (!v && el.tagName === 'SPAN' && el.classList.contains('t-small')) el.setAttribute('hidden', '');
  });
  document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
    el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
      var p = pair.split(':'); var v = dict[p[1]];
      if (v !== undefined) el.setAttribute(p[0], v);
    });
  });
  document.querySelectorAll('[data-lang-set]').forEach(function (b) {
    var on = b.getAttribute('data-lang-set') === lang;
    b.setAttribute(b.getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-pressed', on ? 'true' : 'false');
  });
  var t = { kk: 'Tore.Dombyram: домбыра тартуды үйреніңіз', ru: 'Tore.Dombyram: научитесь играть на домбре', en: 'Tore.Dombyram: learn to play the dombra' };
  document.title = t[lang] || t.kk;
};
window.applyLang(document.documentElement.getAttribute('data-lang') || 'kk');
