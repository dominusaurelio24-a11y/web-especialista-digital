/**
 * tests/taller.test.js
 *
 * Unit tests for the second-business catalogue (Session 6, task 25):
 * Taller Mecánico El Pistón. The template proof is that the SAME
 * agent, diagnosis, dashboard seed and demo data serve this business
 * by swapping ONLY the catalogue file — no code changes elsewhere.
 *
 * The swap is exercised two ways:
 *  - in Node, by requiring catalog-taller.js instead of catalog.js;
 *  - browser-style, by loading catalog-taller.js in a vm context
 *    where it sets window.ComercialCatalog (script-tag swap), and
 *    loading demo-data.js against that swapped catalogue.
 *
 * Run: node tests/taller.test.js
 */

'use strict';

var assert      = require('assert');
var fs          = require('fs');
var path        = require('path');
var vm          = require('vm');
var catalog     = require('../public/js/catalog.js');
var taller      = require('../public/js/catalog-taller.js');
var seguimiento = require('../public/js/seguimiento.js');
var agentLib    = require('../public/js/agent.js');

// ── Test runner ───────────────────────────────────────────────────────────────

var PASS = 0;
var FAIL = 0;

function test(description, fn) {
  try {
    fn();
    console.log('  ✅ ' + description);
    PASS++;
  } catch (err) {
    console.log('  ❌ ' + description);
    console.log('     ' + err.message);
    FAIL++;
  }
}

function read(rel) {
  return fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
}

// Load demo-data.js in a vm with a require() that serves the TALLER
// catalogue instead of catalog.js — the module-level equivalent of
// swapping the <script src> tag in the page.
function loadDemoDataWith(catalogModule) {
  var sandbox = {
    module: { exports: {} },
    console: console,
    require: function (name) {
      if (name === './catalog.js') return catalogModule;
      if (name === './seguimiento.js') return seguimiento;
      if (name === './agent.js') return agentLib;
      throw new Error('unexpected require: ' + name);
    },
  };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(read('public/js/demo-data.js'), sandbox);
  return sandbox.module.exports;
}

// ── Shape parity with the main catalogue ──────────────────────────────────────

console.log('\nCatalogue shape — Taller Mecánico El Pistón');

test('the taller catalogue exposes the same shape as the main catalogue', function () {
  var mainKeys = Object.keys(catalog).sort();
  var tallerKeys = Object.keys(taller).sort();
  assert.deepStrictEqual(tallerKeys, mainKeys);
  assert.strictEqual(typeof taller.getService, 'function');
  assert.strictEqual(typeof taller.getOffer, 'function');
  assert.strictEqual(typeof taller.listServices, 'function');
  assert.strictEqual(typeof taller.listOffers, 'function');
});

test('the workshop is fictional, in Miami, type auto_repair, open Mon–Sat', function () {
  assert.strictEqual(taller.BUSINESS.name, 'Taller Mecánico El Pistón');
  assert.strictEqual(taller.BUSINESS.city, 'Miami, FL');
  assert.strictEqual(taller.BUSINESS.type, 'auto_repair');
  assert.notStrictEqual(taller.BUSINESS.name, catalog.BUSINESS.name);
  assert.deepStrictEqual(taller.HOURS.openDays, [1, 2, 3, 4, 5, 6]);
  assert.deepStrictEqual(taller.HOURS.closedDays, [0]);
  assert.ok(taller.HOURS.label.en.indexOf('Monday') !== -1);
  assert.ok(taller.HOURS.label.es.indexOf('Lunes') !== -1);
});

test('the workshop has exactly 3 services with EN/ES name and description', function () {
  var services = taller.listServices();
  assert.strictEqual(services.length, 3);
  var ids = services.map(function (s) { return s.id; }).sort();
  assert.deepStrictEqual(ids, ['cambio-aceite', 'diagnostico-motor', 'frenos']);
  services.forEach(function (s) {
    assert.ok(s.name.en && s.name.es, s.id + ' has both languages');
    assert.ok(s.description.en && s.description.es, s.id + ' has both descriptions');
    assert.ok(s.priceUSD > 0, s.id + ' has a demo price');
    assert.ok(s.durationMin > 0, s.id + ' has a duration');
  });
  assert.strictEqual(taller.getService('cambio-aceite').priceUSD, 49);
  assert.strictEqual(taller.getService('frenos').priceUSD, 149);
  assert.strictEqual(taller.getService('diagnostico-motor').priceUSD, 99);
  assert.strictEqual(taller.getService('limpieza-hogar'), null, 'no home-services service leaks in');
});

test('the DOMINUS offers are the same package (audit free, setup, monthly)', function () {
  var offers = taller.listOffers();
  assert.strictEqual(offers.length, 3);
  assert.strictEqual(taller.getOffer('audit').priceUSD, 0);
  assert.strictEqual(taller.getOffer('setup').priceUSD, 249);
  assert.strictEqual(taller.getOffer('monthly').priceUSD, 99);
  assert.strictEqual(taller.getOffer('no-such-offer'), null);
});

test('the workshop demo conversion value is US$65 (higher ticket than home services)', function () {
  assert.strictEqual(taller.DEMO.conversionValueUSD, 65);
  assert.strictEqual(taller.DEMO.workingDaysPerMonth, 22);
});

// ── Agent with the swapped catalogue ──────────────────────────────────────────

console.log('\nAgent with the taller catalogue');

test('the greeting names the workshop, in both languages', function () {
  var agent = agentLib.createAgent(taller, seguimiento);
  assert.ok(agent.greeting('es').indexOf('Taller Mecánico El Pistón') !== -1);
  assert.ok(agent.greeting('en').indexOf('Taller Mecánico El Pistón') !== -1);
});

test('a Spanish price question is answered from the workshop catalogue (US$49)', function () {
  var agent = agentLib.createAgent(taller, seguimiento);
  var conv = seguimiento.createConversation('conv-taller-es');
  var reply = agent.answer('¿cuánto cuesta el cambio de aceite?', conv);
  assert.ok(reply.text.indexOf('US$49') !== -1, 'price is the workshop demo price: ' + reply.text);
  assert.ok(reply.text.indexOf('Cambio de Aceite') !== -1);
});

test('an English price question is answered from the workshop catalogue (US$149)', function () {
  var agent = agentLib.createAgent(taller, seguimiento);
  var conv = seguimiento.createConversation('conv-taller-en');
  var reply = agent.answer('how much is a brake service?', conv);
  assert.ok(reply.text.indexOf('US$149') !== -1, 'price is the workshop demo price: ' + reply.text);
  assert.ok(reply.text.indexOf('Brake Service') !== -1);
});

test('hours and address questions return the workshop data, not the home-services data', function () {
  var agent = agentLib.createAgent(taller, seguimiento);
  var conv = seguimiento.createConversation('conv-taller-hours');
  var hours = agent.answer('¿cuál es el horario?', conv);
  assert.ok(hours.text.indexOf('Lunes') !== -1, hours.text);
  var where = agent.answer('¿dónde están?', conv);
  assert.ok(where.text.indexOf('2200 SW 8th Street') !== -1, where.text);
  assert.ok(where.text.indexOf('(305) 555-0173') !== -1, where.text);
  assert.ok(where.text.indexOf('1450 NW 7th') === -1, 'no home-services address leaks in');
});

// ── Full diagnosis with the swapped catalogue ─────────────────────────────────

console.log('\nDiagnosis with the taller catalogue');

test('30/day, answers "when I can" → 12 missed × US$65 = US$780/day, hot, proposal', function () {
  var conv = seguimiento.createConversation('conv-taller-diag');
  seguimiento.answerDiscovery(conv, 'sector', 'other');
  seguimiento.answerDiscovery(conv, 'size', '2-5');
  seguimiento.answerDiscovery(conv, 'attend', 'solo');
  seguimiento.answerDiscovery(conv, 'volume', 30);
  var lead = seguimiento.runDiagnosis(conv, taller, 'lead-taller');
  assert.strictEqual(conv.microResult.missedPerDay, 12);
  assert.strictEqual(conv.microResult.conversionValueUSD, 65);
  assert.strictEqual(conv.microResult.dailyLossUSD, 780);
  assert.strictEqual(conv.microResult.monthlyLossUSD, 780 * 22);
  assert.strictEqual(lead.classification, 'hot');
  assert.strictEqual(lead.nextStep, 'proposal');
  assert.ok(conv.followup && conv.followup.status === 'pending');
});

// ── Browser-style swap: demo data seeded from the taller catalogue ───────────

console.log('\nBrowser-style swap (vm)');

test('loading catalog-taller.js as a script sets window.ComercialCatalog', function () {
  var sandbox = { console: console };
  vm.runInNewContext(read('public/js/catalog-taller.js'), sandbox);
  assert.ok(sandbox.ComercialCatalog, 'global is set');
  assert.strictEqual(sandbox.ComercialCatalog.BUSINESS.name, 'Taller Mecánico El Pistón');
  assert.strictEqual(sandbox.ComercialCatalog.listServices().length, 3);
});

test('chat flow: "tengo un taller mecánico" is understood as sector other, not escalated', function () {
  // QA sesión 7: a workshop visitor answering the sector question
  // with "taller mecánico" used to fall through to the honest
  // "I don't know" + human offer, because no sector shortcut
  // matched automotive words. The sector parser now maps them to
  // "other" so the diagnosis completes in chat.
  var a = agentLib.createAgent(taller, seguimiento);
  var conv = seguimiento.createConversation('taller-chat-1');
  a.answer('Hola', conv);
  var r = a.answer('Tengo un taller mecánico', conv);
  assert.strictEqual(r.intent, 'descubrir');
  assert.strictEqual(conv.needsHuman, false);
  a.answer('Somos 2 a 5 personas', conv);
  a.answer('Contesto cuando puedo', conv);
  var done = a.answer('Recibo unos 30 mensajes al día', conv);
  assert.ok(done.card, 'diagnosis must produce a micro-result card');
  assert.strictEqual(done.card.dailyLossUSD, 780);
  assert.strictEqual(conv.lead.classification, 'hot');
});

test('the demo seed built from the swapped catalogue serves the workshop', function () {
  var demoData = loadDemoDataWith(taller);
  // Saturday 5 Dec 2026 10:00 — follow-ups land Monday 7 Dec 9:00.
  var seed = demoData.seedDemoData(new Date(2026, 11, 5, 10, 0, 0));
  assert.strictEqual(seed.conversations.length, 3);
  var hot = seed.conversations.filter(function (c) {
    return c.state.lead && c.state.lead.classification === 'hot';
  });
  assert.strictEqual(hot.length, 1, 'exactly one hot lead');
  assert.strictEqual(hot[0].state.microResult.dailyLossUSD, 780,
    'hot lead uses the workshop US$65 value, not the US$45 home-services value');
  assert.strictEqual(hot[0].state.microResult.monthlyLossUSD, 780 * 22);
  var pending = demoData.pendingFollowups(seed);
  assert.strictEqual(pending.length, 2);
  pending.forEach(function (fu) {
    assert.strictEqual(fu.dueDate.getDay(), 1, 'due Monday');
    assert.strictEqual(fu.dueDate.getHours(), 9);
  });
});

// ── Summary ─────────────────────────────────────────────────────────────────

console.log('\n' + PASS + ' passed, ' + FAIL + ' failed.');
process.exit(FAIL ? 1 : 0);
