/**
 * i18n.js — EN/ES dictionary + toggle for the Comercial (DOM-06, Session 5)
 *
 * The whole interface is bilingual (Requirement 1.3): EN is the
 * default, ES is one click away. The agent already answers in the
 * visitor's language (agent.js); this module covers the static
 * interface strings of index.html, dashboard.html and the chat
 * widget (chat.js marks its static labels with data-i18n).
 *
 * Usage (browser):
 *   ComercialI18n.init();                 // detect + apply saved/detected lang
 *   ComercialI18n.toggleLang();           // switch es <-> en, persist, re-apply
 *   ComercialI18n.applyI18n(document, 'en');
 *
 * Elements use data-i18n="key" (textContent), data-i18n-placeholder
 * (placeholder attribute) and data-i18n-aria-label (aria-label).
 * Dynamic lists (services/offers) are re-rendered by the page
 * script from catalog.js in the active language.
 *
 * Pure core (translate, toggle) is DOM-free and unit-tested in
 * tests/i18n.test.js. No ES module syntax — classic script for
 * GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();          // Node / tests
  } else {
    root.ComercialI18n = factory();      // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  'use strict';

  var STORAGE_KEY = 'comercial-lang';
  var DEFAULT_LANG = 'en';

  // ── Dictionary ───────────────────────────────────────────────
  // Every key exists in EN and ES. Values are interface labels
  // only — no prices, hours or business facts live here (those
  // come from catalog.js, never invented).

  var STRINGS = {
    'nav.services':   { en: 'Services', es: 'Servicios' },
    'nav.offers':     { en: 'Offers', es: 'Ofertas' },
    'nav.dashboard':  { en: 'Operator panel', es: 'Panel de la operadora' },
    'nav.site':       { en: 'View the site', es: 'Ver el sitio' },
    'hero.title':     { en: 'Your WhatsApp answered, with follow-up, 24/7',
                        es: 'Tu WhatsApp atendido y con seguimiento, 24/7' },
    'hero.subtitle':  { en: 'Chat with our commercial assistant: it diagnoses your business in 4 questions, shows you what you lose today by not answering on time, and proposes the next step.',
                        es: 'Chatea con nuestro asistente comercial: te hace un diagnóstico en 4 preguntas, te muestra lo que pierdes hoy por no contestar a tiempo y te propone el siguiente paso.' },
    'hero.cta':       { en: 'Chat with the assistant', es: 'Chatear con el asistente' },
    'hero.demoNote':  { en: 'Demo — fictional business, demo prices, no real WhatsApp.',
                        es: 'Demo — negocio ficticio, precios de demo, sin WhatsApp real.' },
    'sections.services': { en: 'Services', es: 'Servicios' },
    'sections.offers':   { en: 'Offers of the commercial package', es: 'Ofertas del paquete comercial' },
    'sections.hours':    { en: 'Hours and contact', es: 'Horario y contacto' },
    'footer.text':    { en: 'Soluciones Hogar Miami is a fictional business created for this demo. Fictional address and phone. The assistant is AI: it answers only with the catalogue and the diagnosis of your business.',
                        es: 'Soluciones Hogar Miami es un negocio ficticio creado para esta demo. Dirección y teléfono ficticios. El asistente es IA: responde solo con el catálogo y el diagnóstico de tu negocio.' },
    'chat.title':     { en: 'Commercial assistant', es: 'Asistente comercial' },
    'chat.subtitle':  { en: 'AI · answers in your language', es: 'IA · responde en tu idioma' },
    'chat.placeholder': { en: 'Write your message…', es: 'Escribe tu mensaje…' },
    'chat.send':      { en: 'Send', es: 'Enviar' },
    'chat.demoNote':  { en: 'Demo: the agent is AI, prices are demo prices.',
                        es: 'Demo: el agente es IA, los precios son de demo.' },
    'chat.close':     { en: 'Close chat', es: 'Cerrar chat' },
    'dashboard.title': { en: 'Today: conversations, leads and follow-ups',
                         es: 'Hoy: conversaciones, leads y seguimientos' },
    'dashboard.demoNote': { en: 'Demo — fictional data for today; the WhatsApp thread is simulated, no real WhatsApp.',
                            es: 'Demo — datos ficticios de hoy; el hilo de WhatsApp es simulado, sin WhatsApp real.' },
    'dashboard.reset': { en: 'Reset demo data', es: 'Restablecer datos demo' },
    'lang.toggle':    { en: 'Español', es: 'English' },
  };

  // ── Core (DOM-free) ──────────────────────────────────────────

  function normalizeLang(lang) {
    return lang === 'es' ? 'es' : 'en';
  }

  function translate(key, lang) {
    var entry = STRINGS[key];
    if (!entry) return '';
    return entry[normalizeLang(lang)] || entry.en || '';
  }

  function toggleLang(lang) {
    return normalizeLang(lang) === 'es' ? 'en' : 'es';
  }

  function detectLang(navigatorLang) {
    var nav = (navigatorLang || '').toLowerCase();
    return nav.indexOf('es') === 0 ? 'es' : 'en';
  }

  // Storage is injected so tests can pass a stub; the browser
  // uses localStorage when available.
  function getSavedLang(storage) {
    try {
      var store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!store) return null;
      var saved = store.getItem(STORAGE_KEY);
      return saved === 'es' || saved === 'en' ? saved : null;
    } catch (e) { return null; }
  }

  function saveLang(lang, storage) {
    try {
      var store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (store) store.setItem(STORAGE_KEY, normalizeLang(lang));
    } catch (e) { /* demo storage is best-effort */ }
  }

  // ── DOM ──────────────────────────────────────────────────────
  // applyI18n(root, lang) walks [data-i18n] attributes under
  // root (document or an element) and sets text / placeholder /
  // aria-label. Returns the number of elements updated.
  // No-op (returns 0) when there is no DOM — Node/tests.

  function applyI18n(root, lang) {
    if (typeof document === 'undefined' || !root || !root.querySelectorAll) return 0;
    var l = normalizeLang(lang);
    var updated = 0;
    var els = root.querySelectorAll('[data-i18n]');
    for (var i = 0; i < els.length; i++) {
      var key = els[i].getAttribute('data-i18n');
      var text = translate(key, l);
      if (text) { els[i].textContent = text; updated++; }
    }
    var ph = root.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < ph.length; j++) {
      var ptext = translate(ph[j].getAttribute('data-i18n-placeholder'), l);
      if (ptext) { ph[j].setAttribute('placeholder', ptext); updated++; }
    }
    var al = root.querySelectorAll('[data-i18n-aria-label]');
    for (var k = 0; k < al.length; k++) {
      var atext = translate(al[k].getAttribute('data-i18n-aria-label'), l);
      if (atext) { al[k].setAttribute('aria-label', atext); updated++; }
    }
    if (root === document || (root && root.documentElement)) {
      var html = root.documentElement || (typeof document !== 'undefined' ? document.documentElement : null);
      if (html) html.setAttribute('lang', l);
    }
    return updated;
  }

  // init() — detect the language (saved preference first, then
  // the browser) and apply it to the document. Returns the lang.
  function init(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc) return DEFAULT_LANG;
    var navLang = (typeof navigator !== 'undefined' && navigator.language) ? navigator.language : '';
    var lang = getSavedLang() || detectLang(navLang);
    applyI18n(doc, lang);
    return lang;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_LANG: DEFAULT_LANG,
    STRINGS: STRINGS,
    normalizeLang: normalizeLang,
    translate: translate,
    toggleLang: toggleLang,
    detectLang: detectLang,
    getSavedLang: getSavedLang,
    saveLang: saveLang,
    applyI18n: applyI18n,
    init: init,
  };
}));
