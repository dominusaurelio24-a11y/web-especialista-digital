/**
 * tests/i18n.test.js
 *
 * Unit tests for the EN/ES toggle (Session 5, item 17):
 * dictionary coverage, fallback, toggle, persistence and the
 * DOM apply (no-op without a DOM — Node).
 *
 * Run: node tests/i18n.test.js
 */

'use strict';

var assert = require('assert');
var i18n = require('../public/js/i18n.js');

// ── Test runner ────────────────────────────────────────────────────────────────

var PASS = 0;
var FAIL = 0;
var pendingTests = [];

function test(description, fn) {
  var result;
  try {
    result = fn();
  } catch (err) {
    console.log('  ❌ ' + description);
    console.log('     ' + err.message);
    FAIL++;
    return;
  }
  if (result && typeof result.then === 'function') {
    pendingTests.push(result.then(function () {
      console.log('  ✅ ' + description);
      PASS++;
    }).catch(function (err) {
      console.log('  ❌ ' + description);
      console.log('     ' + err.message);
      FAIL++;
    }));
  } else {
    console.log('  ✅ ' + description);
    PASS++;
  }
}

// ── Dictionary ────────────────────────────────────────────────────────────────

test('every key has both EN and ES strings', function () {
  Object.keys(i18n.STRINGS).forEach(function (key) {
    var entry = i18n.STRINGS[key];
    assert.strictEqual(typeof entry.en, 'string', key + ' missing en');
    assert.ok(entry.en.length > 0, key + ' en is empty');
    assert.strictEqual(typeof entry.es, 'string', key + ' missing es');
    assert.ok(entry.es.length > 0, key + ' es is empty');
  });
});

test('translate returns the requested language', function () {
  assert.strictEqual(i18n.translate('hero.cta', 'es'), 'Chatear con el asistente');
  assert.strictEqual(i18n.translate('hero.cta', 'en'), 'Chat with the assistant');
  assert.strictEqual(i18n.translate('chat.send', 'es'), 'Enviar');
  assert.strictEqual(i18n.translate('chat.send', 'en'), 'Send');
});

test('translate falls back to EN for an unknown language', function () {
  assert.strictEqual(i18n.translate('hero.cta', 'fr'), 'Chat with the assistant');
  assert.strictEqual(i18n.translate('hero.cta', null), 'Chat with the assistant');
});

test('translate returns empty string for an unknown key', function () {
  assert.strictEqual(i18n.translate('no.such.key', 'es'), '');
});

test('the toggle button label shows the OTHER language', function () {
  assert.strictEqual(i18n.translate('lang.toggle', 'es'), 'English');
  assert.strictEqual(i18n.translate('lang.toggle', 'en'), 'Español');
});

// ── Toggle / detect ─────────────────────────────────────────────────────────

test('toggleLang flips es <-> en', function () {
  assert.strictEqual(i18n.toggleLang('es'), 'en');
  assert.strictEqual(i18n.toggleLang('en'), 'es');
  assert.strictEqual(i18n.toggleLang('fr'), 'es');
});

test('detectLang reads the browser language', function () {
  assert.strictEqual(i18n.detectLang('es-ES'), 'es');
  assert.strictEqual(i18n.detectLang('es-MX'), 'es');
  assert.strictEqual(i18n.detectLang('en-US'), 'en');
  assert.strictEqual(i18n.detectLang(''), 'en');
  assert.strictEqual(i18n.detectLang(null), 'en');
});

// ── Persistence (injected storage stub) ─────────────────────────────────────

function memoryStorage() {
  var store = {};
  return {
    getItem: function (k) { return typeof store[k] === 'undefined' ? null : store[k]; },
    setItem: function (k, v) { store[k] = String(v); },
  };
}

test('saveLang + getSavedLang round-trip through storage', function () {
  var storage = memoryStorage();
  assert.strictEqual(i18n.getSavedLang(storage), null);
  i18n.saveLang('es', storage);
  assert.strictEqual(i18n.getSavedLang(storage), 'es');
  i18n.saveLang('en', storage);
  assert.strictEqual(i18n.getSavedLang(storage), 'en');
});

test('getSavedLang ignores an invalid saved value', function () {
  var storage = memoryStorage();
  storage.setItem(i18n.STORAGE_KEY, 'fr');
  assert.strictEqual(i18n.getSavedLang(storage), null);
});

// ── DOM apply (Node has no document) ────────────────────────────────────────

test('applyI18n is a no-op without a DOM', function () {
  assert.strictEqual(i18n.applyI18n(null, 'es'), 0);
  assert.strictEqual(i18n.applyI18n({}, 'es'), 0);
});

test('init returns the default language without a DOM', function () {
  assert.strictEqual(i18n.init(null), 'en');
});

// ── Summary ─────────────────────────────────────────────────────────────────

Promise.all(pendingTests).then(function () {
  console.log('\n' + PASS + ' passed, ' + FAIL + ' failed');
  process.exit(FAIL === 0 ? 0 : 1);
});
