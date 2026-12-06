/**
 * tests/diagnostico.test.js
 *
 * Unit tests for the discovery + diagnosis flow (Session 2):
 * catalogue data, micro-result math, lead classification rules,
 * next-step proposal and follow-up date logic.
 *
 * Run: node tests/diagnostico.test.js
 */

'use strict';

var assert      = require('assert');
var catalog     = require('../public/js/catalog.js');
var seguimiento = require('../public/js/seguimiento.js');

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

function micro(volume, attend) {
  return seguimiento.computeMicroResult({ volume: volume, attend: attend }, catalog);
}

// ── Catalogue ───────────────────────────────────────────────────────────────

console.log('\nCatalogue — Soluciones Hogar Miami');

test('catalogue has exactly 3 services with EN/ES name and description', function () {
  assert.strictEqual(catalog.SERVICES.length, 3);
  catalog.SERVICES.forEach(function (s) {
    assert.ok(s.name.en && s.name.es, s.id + ' missing bilingual name');
    assert.ok(s.description.en && s.description.es, s.id + ' missing bilingual description');
    assert.ok(s.priceUSD > 0, s.id + ' needs a demo price');
    assert.ok(s.durationMin > 0, s.id + ' needs a duration');
  });
});

test('catalogue has exactly 3 offers: audit (free), setup, monthly', function () {
  assert.strictEqual(catalog.OFFERS.length, 3);
  assert.strictEqual(catalog.getOffer('audit').priceUSD, 0);
  assert.strictEqual(catalog.getOffer('setup').priceUSD, 249);
  assert.strictEqual(catalog.getOffer('monthly').priceUSD, 99);
  catalog.OFFERS.forEach(function (o) {
    assert.ok(o.name.en && o.name.es, o.id + ' missing bilingual name');
  });
});

test('business info is the fictional Miami business, open Mon–Sat 8:00–18:00', function () {
  assert.strictEqual(catalog.BUSINESS.name, 'Soluciones Hogar Miami');
  assert.strictEqual(catalog.BUSINESS.city, 'Miami, FL');
  assert.deepStrictEqual(catalog.HOURS.openDays, [1, 2, 3, 4, 5, 6]);
  assert.strictEqual(catalog.HOURS.openTime, '08:00');
  assert.strictEqual(catalog.HOURS.closeTime, '18:00');
});

test('getService / getOffer return null for unknown ids', function () {
  assert.strictEqual(catalog.getService('nope'), null);
  assert.strictEqual(catalog.getOffer('nope'), null);
});

// ── Micro-result math ───────────────────────────────────────────────────────

console.log('\nMicro-result math (missed messages × demo conversion value)');

test('20 messages/day, answers "when I can" (40% missed) → 8 missed, $360/day, $7,920/month', function () {
  var m = micro(20, 'solo');
  assert.strictEqual(m.missedRate, 0.40);
  assert.strictEqual(m.missedPerDay, 8);
  assert.strictEqual(m.conversionValueUSD, 45);
  assert.strictEqual(m.dailyLossUSD, 360);
  assert.strictEqual(m.monthlyLossUSD, 7920);
});

test('missed messages round to the nearest whole message (7 × 35% = 2.45 → 2)', function () {
  var m = micro(7, 'off_hours');
  assert.strictEqual(m.missedPerDay, 2);
  assert.strictEqual(m.dailyLossUSD, 90);
});

test('business that answers almost everything (5% missed) loses almost nothing', function () {
  var m = micro(20, 'fine');
  assert.strictEqual(m.missedPerDay, 1);
  assert.strictEqual(m.dailyLossUSD, 45);
});

test('zero volume → zero loss, never negative or NaN', function () {
  var m = micro(0, 'solo');
  assert.strictEqual(m.missedPerDay, 0);
  assert.strictEqual(m.dailyLossUSD, 0);
  assert.strictEqual(m.monthlyLossUSD, 0);
  var bad = seguimiento.computeMicroResult({ volume: 'not-a-number', attend: 'solo' }, catalog);
  assert.strictEqual(bad.dailyLossUSD, 0);
  var neg = seguimiento.computeMicroResult({ volume: -5, attend: 'solo' }, catalog);
  assert.strictEqual(neg.dailyLossUSD, 0);
});

test('unknown "attend" answer → 0% missed rate, no invented loss', function () {
  var m = micro(20, 'unknown-answer');
  assert.strictEqual(m.missedRate, 0);
  assert.strictEqual(m.dailyLossUSD, 0);
});

test('micro-result carries the demo-estimate label in both languages', function () {
  var m = micro(10, 'solo');
  assert.strictEqual(m.estimateLabel.en, 'Demo estimate');
  assert.strictEqual(m.estimateLabel.es, 'Estimación de demo');
});

// ── Lead classification ─────────────────────────────────────────────────────

console.log('\nLead classification (hot / warm / cold)');

test('hot: daily loss $540 (>= $500) → hot', function () {
  var m = micro(30, 'solo'); // 12 missed × $45 = $540
  assert.strictEqual(m.dailyLossUSD, 540);
  assert.strictEqual(seguimiento.classifyLead(m, { volume: 30 }), 'hot');
});

test('hot boundary: exactly $500/day is hot', function () {
  // 25 × 40% = 10 missed → $450; use a synthetic micro-result for the exact boundary.
  var m = { dailyLossUSD: 500, missedRate: 0.40 };
  assert.strictEqual(seguimiento.classifyLead(m, { volume: 10 }), 'hot');
});

test('hot by volume: 30/day with 35% missed is hot even though daily loss is $495', function () {
  var m = micro(30, 'off_hours'); // 11 missed (10.5 rounds up) × $45 = $495
  assert.strictEqual(m.dailyLossUSD, 495);
  assert.strictEqual(seguimiento.classifyLead(m, { volume: 30 }), 'hot');
});

test('warm: daily loss $360 (>= $150, below $500) → warm', function () {
  var m = micro(20, 'solo');
  assert.strictEqual(seguimiento.classifyLead(m, { volume: 20 }), 'warm');
});

test('warm boundary: exactly $150/day is warm, $149 is cold', function () {
  assert.strictEqual(seguimiento.classifyLead({ dailyLossUSD: 150, missedRate: 0.05 }, { volume: 5 }), 'warm');
  assert.strictEqual(seguimiento.classifyLead({ dailyLossUSD: 149, missedRate: 0.05 }, { volume: 5 }), 'cold');
});

test('cold: tiny volume and low missed rate → cold', function () {
  var m = micro(5, 'fine'); // 0 missed (0.25 rounds to 0)
  assert.strictEqual(m.missedPerDay, 0);
  assert.strictEqual(seguimiento.classifyLead(m, { volume: 5 }), 'cold');
});

// ── Next-step proposal ──────────────────────────────────────────────────────

console.log('\nNext-step proposal');

test('hot → proposal, warm → call, cold → free audit', function () {
  assert.strictEqual(seguimiento.proposeNextStep('hot'), 'proposal');
  assert.strictEqual(seguimiento.proposeNextStep('warm'), 'call');
  assert.strictEqual(seguimiento.proposeNextStep('cold'), 'audit');
});

test('unknown classification falls back to the free audit', function () {
  assert.strictEqual(seguimiento.proposeNextStep('???'), 'audit');
});

// ── Follow-up date logic ────────────────────────────────────────────────────

console.log('\nFollow-up dates (next business day, 9:00 AM, Sunday skipped)');

test('follow-up from a Friday is due Saturday at 9:00', function () {
  // 4 Dec 2026 is a Friday.
  var due = seguimiento.nextBusinessDay(new Date(2026, 11, 4, 15, 30));
  assert.strictEqual(due.getDay(), 6); // Saturday
  assert.strictEqual(due.getDate(), 5);
  assert.strictEqual(due.getHours(), 9);
});

test('follow-up from a Saturday skips Sunday and lands on Monday', function () {
  // 5 Dec 2026 is a Saturday; 6 Dec is Sunday (closed).
  var due = seguimiento.nextBusinessDay(new Date(2026, 11, 5, 10, 0));
  assert.strictEqual(due.getDay(), 1); // Monday
  assert.strictEqual(due.getDate(), 7);
});

test('follow-up from a weekday is due the next day', function () {
  var due = seguimiento.nextBusinessDay(new Date(2026, 11, 7, 10, 0)); // Monday 7 Dec
  assert.strictEqual(due.getDay(), 2); // Tuesday
  assert.strictEqual(due.getDate(), 8);
});

test('createFollowup starts pending with the lead next step; marking done keeps history', function () {
  var lead = { id: 'lead-1', nextStep: 'call', classification: 'warm' };
  var fu = seguimiento.createFollowup(lead, new Date(2026, 11, 4, 15, 30));
  assert.strictEqual(fu.status, 'pending');
  assert.strictEqual(fu.leadId, 'lead-1');
  assert.strictEqual(fu.nextStep, 'call');
  assert.strictEqual(fu.classification, 'warm');
  seguimiento.markFollowupDone(fu);
  assert.strictEqual(fu.status, 'done');
  assert.strictEqual(fu.leadId, 'lead-1');
});

// ── Conversation flow ───────────────────────────────────────────────────────

console.log('\nConversation state machine');

test('discovery asks the 4 questions in order, then diagnosis runs end to end', function () {
  var conv = seguimiento.createConversation('conv-test');
  assert.strictEqual(seguimiento.currentStep(conv).id, 'descubrimiento');
  assert.strictEqual(seguimiento.nextDiscoveryQuestion(conv).key, 'sector');

  var q = seguimiento.answerDiscovery(conv, 'sector', 'home_services');
  assert.strictEqual(q.key, 'size');
  q = seguimiento.answerDiscovery(conv, 'size', '2-5');
  assert.strictEqual(q.key, 'attend');
  q = seguimiento.answerDiscovery(conv, 'attend', 'solo');
  assert.strictEqual(q.key, 'volume');
  q = seguimiento.answerDiscovery(conv, 'volume', 20);
  assert.strictEqual(q, null);
  assert.strictEqual(seguimiento.nextDiscoveryQuestion(conv), null);

  var lead = seguimiento.runDiagnosis(conv, catalog, 'lead-test');
  assert.strictEqual(conv.microResult.dailyLossUSD, 360);
  assert.strictEqual(lead.classification, 'warm');
  assert.strictEqual(lead.nextStep, 'call');
  assert.strictEqual(conv.followup.status, 'pending');
  assert.strictEqual(seguimiento.currentStep(conv).id, 'seguimiento');
});

test('escalating to a human flags the conversation without losing the diagnosis', function () {
  var conv = seguimiento.createConversation('conv-test-2');
  seguimiento.answerDiscovery(conv, 'sector', 'retail');
  seguimiento.answerDiscovery(conv, 'size', '1');
  seguimiento.answerDiscovery(conv, 'attend', 'fine');
  seguimiento.answerDiscovery(conv, 'volume', 5);
  seguimiento.runDiagnosis(conv, catalog, 'lead-test-2');
  seguimiento.escalateToHuman(conv);
  assert.strictEqual(conv.needsHuman, true);
  assert.strictEqual(conv.lead.classification, 'cold');
});

test('the flow has all 11 steps in the DOM-06 order', function () {
  var ids = seguimiento.FLOW_STEPS.map(function (s) { return s.id; });
  assert.deepStrictEqual(ids, [
    'descubrimiento', 'investigacion', 'diagnostico', 'priorizacion',
    'seleccion-oferta', 'microresultado', 'contacto', 'clasificacion',
    'seguimiento', 'aprendizaje', 'optimizacion',
  ]);
});

// ── Summary ─────────────────────────────────────────────────────────────────

console.log('\n' + PASS + ' passed, ' + FAIL + ' failed.\n');
process.exit(FAIL === 0 ? 0 : 1);
