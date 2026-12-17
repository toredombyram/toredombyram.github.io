/* Tore.Dombyram: the page's behaviour. Everything the owner edits lives in content.js (window.SITE).
   Safety: content is written with textContent and checked links only, never innerHTML. */
const SITE = window.SITE || {};
const html = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lang = () => html.dataset.lang || 'kk';
const t = (k, vars) => {
  let v = (window.I18N[lang()] || {})[k] ?? (window.I18N.kk[k] ?? k);
  if (vars) for (const [a, b] of Object.entries(vars)) v = v.replace(`{${a}}`, b);
  return v;
};
const pick = (o) => (o && typeof o === 'object') ? (o[lang()] ?? o.kk ?? '') : (o ?? '');
const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/* only https links to the hosts the site really uses */
const SAFE_HOSTS = ['wa.me', 'api.whatsapp.com', 'www.instagram.com', 'instagram.com', 'www.tiktok.com', 'tiktok.com', '2gis.kz', 'go.2gis.com'];
function safeUrl(u) {
  try {
    const url = new URL(u, location.href);
    if (url.protocol !== 'https:' || !SAFE_HOSTS.includes(url.hostname)) return null;
    return url.href;
  } catch { return null; }
}
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
const money = (n) => n.toLocaleString('ru-RU').replace(/ /g, ' ') + ' ₸';

/* ------------------------------------------------------------ content */
function waBookUrl() {
  const base = safeUrl(SITE.links?.whatsapp) || 'https://wa.me/77472524385';
  const u = new URL(base);
  const text = pick(SITE.links?.whatsappText);
  if (text) u.searchParams.set('text', text);
  return u.href;
}
function bindLinks() {
  const L = SITE.links || {};
  const map = { whatsapp: L.whatsapp, twogis: L.twogis, twogisReviews: L.twogisReviews, instagram: L.instagram, tiktok: L.tiktok };
  $$('[data-link]').forEach((a) => {
    const key = a.dataset.link;
    if (key === 'twogisReviews-local') return;
    const href = key === 'whatsappBook' ? waBookUrl() : safeUrl(map[key]);
    if (href) a.href = href;
  });
}
function bindPlace() {
  const P = SITE.place || {};
  $$('[data-place]').forEach((n) => {
    const v = P[n.dataset.place];
    if (v != null) n.textContent = pick(v);
  });
  const first = (SITE.tariffs || []).find((x) => x.id === 'first');
  if (first && typeof first.price === 'number') $$('[data-price="first"]').forEach((n) => { n.textContent = money(first.price); });
  if (SITE.video?.duration) $$('[data-video-duration]').forEach((n) => { n.textContent = SITE.video.duration; });
}
function toggleSections() {
  const S = SITE.sections || {};
  $$('[data-section]').forEach((s) => { s.hidden = S[s.dataset.section] === false; });
  $$('.topbar__link, .sheet__nav a, .foot__links a').forEach((a) => {
    const target = $(a.getAttribute('href'));
    if (target?.hidden) a.hidden = true;
  });
}

function renderReviews() {
  const box = $('[data-reviews]');
  if (!box) return;
  box.textContent = '';
  const fmt = new Intl.DateTimeFormat({ ru: 'ru-RU', en: 'en-GB' }[lang()] || 'kk-KZ', { day: 'numeric', month: 'long', year: 'numeric' });
  for (const r of SITE.reviews || []) {
    const card = el('article', 'review');
    const head = el('div', 'review__head');
    const ava = el('span', 'review__ava', (r.name || '?').trim().charAt(0));
    ava.setAttribute('aria-hidden', 'true');
    const who = el('div', 'review__who');
    who.append(el('p', 'review__name', r.name || ''));
    const d = new Date(r.date);
    const meta = el('p', 'review__meta', isNaN(d) ? '' : fmt.format(d));
    who.append(meta);
    const stars = el('p', 'stars review__stars', '★'.repeat(Math.max(0, Math.min(5, r.stars || 5))));
    stars.setAttribute('role', 'img');
    stars.setAttribute('aria-label', t('reviews_stars', { n: r.stars || 5 }));
    head.append(ava, who, stars);
    const text = el('p', 'review__text', r.text || '');
    text.lang = 'kk';
    card.append(head, text);
    if (r.visits) {
      const foot = el('p', 'review__foot');
      foot.append(el('span', 'review__badge', t('reviews_verified')), el('span', null, t('reviews_visits', { n: r.visits })));
      card.append(foot);
    }
    box.append(card);
  }
  /* every review is shown whole: they are short, and a fold hid words under its button on a phone */
}

function renderTariffs() {
  const list = $('[data-tariffs]');
  if (!list) return;
  list.textContent = '';
  for (const x of SITE.tariffs || []) {
    const li = el('li', 'tariff');
    const main = el('div', 'tariff__main');
    main.append(el('p', 'tariff__name', pick(x.name)), el('p', 'tariff__note', pick(x.note)));
    /* a paid price is shown only inside the booking frame; here: free, or by agreement */
    const price = el('p', 'tariff__price', x.price === 0 ? t('tariffs_free') : (x.price == null ? t('tariffs_ask') : ''));
    let act;
    if (x.id === 'free') {
      /* the page's second (and last) way into the film: small, quiet, with a play mark */
      act = el('button', 'btn btn--secondary btn--sm btn--watch');
      act.type = 'button';
      const ic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ic.setAttribute('viewBox', '0 0 24 24'); ic.setAttribute('aria-hidden', 'true'); ic.classList.add('btn__glyph');
      const tri = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      tri.setAttribute('d', 'M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z');
      ic.append(tri); act.append(ic, el('span', null, t('tariffs_watch')));
      act.addEventListener('click', () => player.open());
    } else if (x.id === 'first') {
      act = el('button', 'btn btn--primary btn--sm', t('tariffs_book'));
      act.type = 'button';
      act.addEventListener('click', (e) => book.open(e));
    } else {
      act = el('a', 'btn btn--secondary btn--sm', x.price == null ? t('tariffs_askBtn') : t('tariffs_book'));
      act.href = waBookUrl(); act.target = '_blank'; act.rel = 'noopener noreferrer';
    }
    li.append(main, price, act);
    list.append(li);
  }
}

const SOCIAL = [
  { key: 'instagram', name: 'Instagram', handle: '@tore.dombyram', icon: 'icons/instagram.svg' },
  { key: 'tiktok', name: 'TikTok', handle: '@tore.dombyramm', icon: 'icons/tiktok.svg' },
  { key: 'twogis', name: '2ГИС', handle: 'Tore.Dombyram', icon: null },
  { key: 'whatsapp', name: 'WhatsApp', handle: '+7 747 252 43 85', icon: 'icons/whatsapp.svg' }
];
function renderSocials() {
  $$('[data-socials]').forEach((box) => {
    box.textContent = '';
    for (const s of SOCIAL) {
      const href = safeUrl(SITE.links?.[s.key]);
      if (!href) continue;
      const a = el('a', `social social--${s.key}`);
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
      const tile = el('span', 'social__tile');
      tile.setAttribute('aria-hidden', 'true');
      if (s.icon) {
        const img = el('img'); img.src = s.icon; img.alt = ''; img.width = 28; img.height = 28; img.decoding = 'async';
        tile.append(img);
      } else {
        tile.classList.add('social__tile--gis');
        tile.append(el('span', null, '2ГИС'));
      }
      const txt = el('span', 'social__txt');
      txt.append(el('span', 'social__name', s.name), el('span', 'social__handle', t(`social_${s.key}`)));
      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrow.setAttribute('viewBox', '0 0 24 24'); arrow.setAttribute('aria-hidden', 'true'); arrow.classList.add('social__arrow');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', 'M7 17 17 7M7 7h10v10');
      arrow.append(path);
      a.append(tile, txt, arrow);
      box.append(a);
    }
  });
}

function renderAll() {
  bindLinks(); bindPlace(); renderReviews(); renderTariffs(); renderSocials(); updateResume();
}

/* ------------------------------------------------------------ language and theme */
function setLang(l) {
  if (!['kk', 'ru', 'en'].includes(l)) return;
  save('td-lang', l);
  window.applyLang(l);
  renderAll();
  player.relabel();
}
$$('[data-lang-set]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.langSet)));

const themeMeta = () => $$('meta[name="theme-color"]');
function setTheme(mode, persist = true) {
  if (mode === 'light' || mode === 'dark') html.dataset.theme = mode; else delete html.dataset.theme;
  if (persist) save('td-theme', mode);
  $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeSet === mode)));
  const dark = mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  themeMeta().forEach((m) => { m.content = dark ? '#120e0b' : '#f6f1e9'; m.removeAttribute('media'); });
}
const startTheme = (SITE.look?.showThemeSwitch !== false && read('td-theme')) || SITE.look?.theme || 'auto';
if (SITE.look?.showThemeSwitch === false) $('[data-theme-group]')?.setAttribute('hidden', '');
setTheme(startTheme, false);
$$('[data-theme-set]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeSet)));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!html.dataset.theme) setTheme('auto', false); });

/* ------------------------------------------------------------ menu sheet */
const sheet = $('[data-menu]');
const openBtn = $('[data-menu-open]');
let lastFocus = null;
function openMenu() {
  lastFocus = document.activeElement;
  sheet.hidden = false;
  requestAnimationFrame(() => sheet.classList.add('is-open'));
  openBtn.setAttribute('aria-expanded', 'true');
  document.body.classList.add('no-scroll');
  $('.sheet__nav a', sheet)?.focus({ preventScroll: true });
}
function closeMenu(restore = true) {
  sheet.classList.remove('is-open');
  openBtn.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('no-scroll');
  setTimeout(() => { sheet.hidden = true; }, reducedMotion.matches ? 0 : 260);
  if (restore) lastFocus?.focus?.({ preventScroll: true });
}
openBtn.addEventListener('click', openMenu);
$$('[data-menu-close]').forEach((b) => b.addEventListener('click', () => closeMenu()));
$$('[data-menu-link]').forEach((a) => a.addEventListener('click', () => closeMenu(false)));
sheet.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMenu();
  if (e.key === 'Tab') trapTab(e, $('.sheet__panel', sheet));
});
function trapTab(e, box) {
  const f = $$('a[href], button:not([disabled]), input, [tabindex="0"]', box).filter((n) => n.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

/* the bar turns solid once the page moves; the phone bar shows once the hero's buttons are gone */
const topbar = $('[data-topbar]');
const bar = $('[data-actionbar]');
const heroActions = $('.hero-d__actions');
const onScroll = () => topbar.classList.toggle('is-scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
if (bar && heroActions && 'IntersectionObserver' in window) {
  bar.hidden = false;
  new IntersectionObserver(([e]) => {
    bar.classList.toggle('is-on', !e.isIntersecting && e.boundingClientRect.top < 0);
  }).observe(heroActions);
}

/* ------------------------------------------------------------ language gate: first visit only, the page blurred behind it */
(function () {
  const gate = $('[data-gate]');
  if (!gate || read('td-lang')) return;
  const behind = [...document.body.children].filter((n) => n !== gate && n.tagName !== 'SCRIPT');
  behind.forEach((n) => n.setAttribute('inert', ''));
  gate.hidden = false;
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => requestAnimationFrame(() => gate.classList.add('is-open')));
  const first = $('[data-gate-lang="' + lang() + '"]', gate) || $('[data-gate-lang]', gate);
  setTimeout(() => first.focus({ preventScroll: true }), 120);
  function done(l) {
    setLang(l);
    behind.forEach((n) => n.removeAttribute('inert'));
    document.body.classList.remove('no-scroll');
    gate.classList.remove('is-open');
    setTimeout(() => { gate.hidden = true; }, reducedMotion.matches ? 0 : 320);
  }
  $$('[data-gate-lang]', gate).forEach((b) => b.addEventListener('click', () => done(b.dataset.gateLang)));
  gate.addEventListener('keydown', (e) => { if (e.key === 'Tab') trapTab(e, $('.gate__panel', gate)); });
})();

/* ------------------------------------------------------------ booking frame: the page blurred behind it */
const book = (() => {
  const box = $('[data-book-box]');
  const panel = $('.book__panel', box);
  let opener = null;
  function open(e) {
    opener = e?.currentTarget || document.activeElement;
    box.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('is-open')));
    document.body.classList.add('no-scroll');
    setTimeout(() => $('.book__go', box).focus({ preventScroll: true }), 80);
  }
  function close() {
    box.classList.remove('is-open');
    document.body.classList.remove('no-scroll');
    setTimeout(() => { box.hidden = true; }, reducedMotion.matches ? 0 : 240);
    opener?.focus?.({ preventScroll: true });
  }
  $$('[data-book-close]', box).forEach((b) => b.addEventListener('click', close));
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') trapTab(e, panel);
  });
  return { open, close };
})();

/* ------------------------------------------------------------ player */
const fmtTime = (s) => {
  s = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const POS_KEY = 'td-lesson-pos';
function updateResume() {
  const pos = parseFloat(read(POS_KEY) || '0');
  $$('[data-resume]').forEach((n) => {
    n.hidden = !(pos > 10);
    if (pos > 10) n.textContent = t('lesson_resume', { t: fmtTime(pos) });
  });
}

const player = (() => {
  const dlg = $('[data-player]');
  const v = $('[data-video]', dlg);
  const stage = $('[data-stage]', dlg);
  const scrub = $('[data-scrub]', dlg);
  const fill = $('[data-fill]', dlg), buf = $('[data-buf]', dlg), knob = $('[data-knob]', dlg), tip = $('[data-tip]', dlg);
  const cur = $('[data-cur]', dlg), dur = $('[data-dur]', dlg);
  const spin = $('.player__spin', dlg), flash = $('[data-flash]', dlg);
  const muteBtn = $('[data-mute]', dlg), vol = $('[data-vol]', dlg), speedBtn = $('[data-speed]', dlg), fsBtn = $('[data-fs]', dlg);
  const SPEEDS = [1, 1.25, 1.5, 0.75];
  if (typeof dlg.showModal !== 'function') {
    dlg.classList.add('is-poly');
    dlg.showModal = () => { dlg.setAttribute('open', ''); };
    dlg.close = () => { if (!dlg.hasAttribute('open')) return; dlg.removeAttribute('open'); dlg.dispatchEvent(new Event('close')); };
    dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') dlg.close(); });
  }
  let idle = null, opener = null, loaded = false;

  if (SITE.video?.src) $('source', v).src = SITE.video.src;
  if (SITE.video?.poster) v.poster = SITE.video.poster;

  const total = () => (isFinite(v.duration) && v.duration) || 332;
  function paint() {
    const p = v.currentTime / total();
    fill.style.transform = `scaleX(${p})`;
    knob.style.left = `${p * 100}%`;
    cur.textContent = fmtTime(v.currentTime);
    scrub.setAttribute('aria-valuenow', String(Math.floor(v.currentTime)));
    scrub.setAttribute('aria-valuetext', `${fmtTime(v.currentTime)} / ${fmtTime(total())}`);
  }
  function paintBuf() {
    if (!v.buffered.length) return;
    buf.style.transform = `scaleX(${v.buffered.end(v.buffered.length - 1) / total()})`;
  }
  function state() {
    dlg.classList.toggle('is-playing', !v.paused);
    $$('[data-toggle]', dlg).forEach((b) => b.setAttribute('aria-label', t(v.paused ? 'player_play' : 'player_pause')));
    wake();
  }
  function wake() {
    dlg.classList.remove('is-idle');
    clearTimeout(idle);
    if (!v.paused) idle = setTimeout(() => dlg.classList.add('is-idle'), 2600);
  }
  function toggle() { if (v.paused) v.play().catch(() => {}); else v.pause(); }
  function skip(s) {
    v.currentTime = Math.min(total() - 0.2, Math.max(0, v.currentTime + s));
    flash.textContent = `${s > 0 ? '+' : '−'}${Math.abs(s)}`;
    flash.classList.remove('is-on'); void flash.offsetWidth; flash.classList.add('is-on');
  }
  function seekAt(x) {
    const r = scrub.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (x - r.left) / r.width));
    v.currentTime = p * total();
    paint();
  }
  function relabel() {
    muteBtn.setAttribute('aria-label', t(v.muted ? 'player_unmute' : 'player_mute'));
    state();
  }

  function open(e) {
    opener = e?.currentTarget || document.activeElement;
    if (!loaded) { v.preload = 'auto'; v.load(); loaded = true;
      const pos = parseFloat(read(POS_KEY) || '0');
      if (pos > 10 && pos < total() - 15) v.addEventListener('loadedmetadata', () => { v.currentTime = pos; }, { once: true });
    }
    dlg.showModal();
    document.body.classList.add('no-scroll');
    dlg.classList.remove('is-ended');
    v.play().catch(() => state());
    $('[data-toggle].pbtn', dlg).focus({ preventScroll: true });
  }
  function close() {
    v.pause();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    dlg.close();
  }
  dlg.addEventListener('close', () => {
    v.pause();
    document.body.classList.remove('no-scroll');
    save(POS_KEY, String(v.ended ? 0 : v.currentTime));
    updateResume();
    opener?.focus?.({ preventScroll: true });
  });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

  $$('[data-play]').forEach((b) => b.addEventListener('click', open));
  /* the end screen's button: leave the film, open the booking frame */
  $$('[data-book]', dlg).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); close(); book.open(); }));
  $('[data-player-close]', dlg).addEventListener('click', close);
  $$('[data-toggle]', dlg).forEach((b) => b.addEventListener('click', toggle));
  v.addEventListener('click', toggle);
  v.addEventListener('dblclick', () => fsBtn.click());
  $$('[data-skip]', dlg).forEach((b) => b.addEventListener('click', () => skip(+b.dataset.skip)));
  v.addEventListener('play', state); v.addEventListener('pause', state);
  v.addEventListener('timeupdate', () => { paint(); if (Math.floor(v.currentTime) % 5 === 0) save(POS_KEY, String(v.currentTime)); });
  v.addEventListener('progress', paintBuf);
  v.addEventListener('loadedmetadata', () => { dur.textContent = fmtTime(v.duration); scrub.setAttribute('aria-valuemax', String(Math.floor(v.duration))); paint(); });
  v.addEventListener('waiting', () => { spin.hidden = false; });
  ['playing', 'canplay', 'pause'].forEach((ev) => v.addEventListener(ev, () => { spin.hidden = true; }));
  v.addEventListener('ended', () => { dlg.classList.add('is-ended'); save(POS_KEY, '0'); state(); });
  v.addEventListener('error', () => { flash.textContent = t('player_error'); flash.classList.add('is-on', 'is-msg'); }, true);
  /* no "save video" menu, no dragging the film out, no long-press menu on a phone */
  ['contextmenu', 'dragstart'].forEach((ev) => stage.addEventListener(ev, (e) => e.preventDefault()));

  /* scrubbing: mouse, touch and pen */
  let dragging = false;
  scrub.addEventListener('pointerdown', (e) => { dragging = true; scrub.setPointerCapture(e.pointerId); seekAt(e.clientX); scrub.classList.add('is-drag'); });
  scrub.addEventListener('pointermove', (e) => {
    const r = scrub.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    tip.hidden = false; tip.textContent = fmtTime(p * total()); tip.style.left = `${p * 100}%`;
    if (dragging) seekAt(e.clientX);
  });
  scrub.addEventListener('pointerleave', () => { tip.hidden = true; });
  ['pointerup', 'pointercancel'].forEach((ev) => scrub.addEventListener(ev, () => { dragging = false; scrub.classList.remove('is-drag'); }));
  scrub.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { skip(5); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { skip(-5); e.preventDefault(); }
    if (e.key === 'Home') { v.currentTime = 0; e.preventDefault(); }
    if (e.key === 'End') { v.currentTime = total() - 1; e.preventDefault(); }
  });

  muteBtn.addEventListener('click', () => { v.muted = !v.muted; if (!v.muted && v.volume === 0) v.volume = 1; });
  vol.addEventListener('input', () => { v.volume = +vol.value; v.muted = v.volume === 0; });
  v.addEventListener('volumechange', () => {
    dlg.classList.toggle('is-muted', v.muted || v.volume === 0);
    vol.value = v.muted ? 0 : v.volume;
    relabel();
  });
  speedBtn.addEventListener('click', () => {
    const i = (SPEEDS.indexOf(v.playbackRate) + 1) % SPEEDS.length;
    v.playbackRate = SPEEDS[i];
    speedBtn.textContent = `${String(SPEEDS[i]).replace('.', ',')}×`;
  });
  fsBtn.addEventListener('click', () => {
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
    if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
    else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();       /* iPhone */
  });
  document.addEventListener('fullscreenchange', () => dlg.classList.toggle('is-fs', !!document.fullscreenElement));

  ['pointermove', 'pointerdown', 'touchstart'].forEach((ev) => stage.addEventListener(ev, wake, { passive: true }));
  dlg.addEventListener('keydown', (e) => {
    if (e.target === vol || e.target === scrub) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') { e.preventDefault(); toggle(); }
    else if (k === 'arrowright' || k === 'l') { e.preventDefault(); skip(10); }
    else if (k === 'arrowleft' || k === 'j') { e.preventDefault(); skip(-10); }
    else if (k === 'm') muteBtn.click();
    else if (k === 'f') fsBtn.click();
    else if (k === 'tab') trapTab(e, dlg);
    wake();
  });

  return { open, relabel };
})();

$$('[data-book]').forEach((b) => { if (!b.closest('[data-player]')) b.addEventListener('click', book.open); });

/* ------------------------------------------------------------ start */
toggleSections();
renderAll();
