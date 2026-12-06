/**
 * tests/seguimiento.test.js
 *
 * Unit tests for the follow-up and conversation-state-machine parts
 * of seguimiento.js (Session 6, task 26) that diagnostico.test.js
 * does not cover: Sunday as input, input-date immutability,
 * follow-up identity, discovery progression helpers and a second
 * diagnosis on the same conversation.
 *
 * Run: node tests/seguimiento.test.js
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

function fullAnswers() {
  return { sector: 'food', size: '2-5', attend: 'solo', volume: 30 };
}

function diagnosedConversation() {
  var conv = seguimiento.createConversation('conv-test');
  seguimiento.answerDiscovery(conv, 'sector', 'food');
  seguimiento.answerDiscovery(conv, 'size', '2-5');
  seguimiento.answerDiscovery(conv, 'attend', 'solo');
  seguimiento.answerDiscovery(conv, 'volume', 30);
  seguimiento.runDiagnosis(conv, catalog, 'lead-test');
  return conv;
}

// ── Follow-up dates ───────────────────────────────────────────────────────────

console.log('\nFollow-up dates');

test('follow-up from a Sunday skips to Monday at 9:00', function () {
  // Sunday 6 Dec 2026 15:00 Bogotá.
  var from = new Date(2026, 11, 6, 15, 0, 0);
  var due = seguimiento.nextBusinessDay(from);
  assert.strictEqual(due.getDay(), 1, 'due on Monday');
  assert.strictEqual(due.getDate(), 7);
  assert.strictEqual(due.getHours(), 9);
  assert.strictEqual(due.getMinutes(), 0);
});

test('nextBusinessDay does not mutate the input date', function () {
  var from = new Date(2026, 11, 5, 10, 30, 0); // Saturday
  var copy = new Date(from.getTime());
  seguimiento.nextBusinessDay(from);
  assert.strictEqual(from.getTime(), copy.getTime());
});

test('nextBusinessDay from a Monday lands on Tuesday at 9:00', function () {
  var from = new Date(2026, 11, 7, 20, 0, 0); // Monday
  var due = seguimiento.nextBusinessDay(from);
  assert.strictEqual(due.getDay(), 2);
  assert.strictEqual(due.getDate(), 8);
  assert.strictEqual(due.getHours(), 9);
});

test('createFollowup carries the lead id, next step and classification', function () {
  var conv = diagnosedConversation();
  var fu = conv.followup;
  assert.strictEqual(fu.leadId, 'lead-test');
  assert.strictEqual(fu.status, 'pending');
  assert.strictEqual(fu.nextStep, 'proposal');
  assert.strictEqual(fu.classification, 'hot');
  assert.ok(fu.note.en.indexOf('no real SMS') !== -1, 'EN note says no real message is sent');
  assert.ok(fu.note.es.indexOf('no se envía SMS') !== -1, 'ES note says no real message is sent');
});

test('two follow-ups created in sequence carry ids and the same due date', function () {
  var lead = { id: 'lead-a', nextStep: 'call', classification: 'warm' };
  var a = seguimiento.createFollowup(lead, new Date(2026, 11, 5, 10, 0, 0));
  var b = seguimiento.createFollowup(lead, new Date(2026, 11, 5, 10, 0, 0));
  assert.ok(typeof a.id === 'string' && a.id.indexOf('fu-') === 0, 'id has the fu- prefix');
  assert.ok(typeof b.id === 'string' && b.id.indexOf('fu-') === 0, 'id has the fu- prefix');
  assert.strictEqual(a.dueDate.getTime(), b.dueDate.getTime(), 'same due date, same lead');
});

test('markFollowupDone returns the same object with status done', function () {
  var lead = { id: 'lead-a', nextStep: 'audit', classification: 'cold' };
  var fu = seguimiento.createFollowup(lead, new Date(2026, 11, 5, 10, 0, 0));
  var done = seguimiento.markFollowupDone(fu);
  assert.strictEqual(done, fu, 'same object');
  assert.strictEqual(done.status, 'done');
});

// ── Discovery progression ─────────────────────────────────────────────────────

console.log('\nDiscovery progression');

test('nextDiscoveryQuestion returns the questions in order', function () {
  var conv = seguimiento.createConversation('conv-order');
  assert.strictEqual(seguimiento.nextDiscoveryQuestion(conv).key, 'sector');
  seguimiento.answerDiscovery(conv, 'sector', 'retail');
  assert.strictEqual(seguimiento.nextDiscoveryQuestion(conv).key, 'size');
  seguimiento.answerDiscovery(conv, 'size', '1');
  assert.strictEqual(seguimiento.nextDiscoveryQuestion(conv).key, 'attend');
  seguimiento.answerDiscovery(conv, 'attend', 'fine');
  assert.strictEqual(seguimiento.nextDiscoveryQuestion(conv).key, 'volume');
  seguimiento.answerDiscovery(conv, 'volume', 5);
  assert.strictEqual(seguimiento.nextDiscoveryQuestion(conv), null);
});

test('currentStep moves from descubrimiento to investigacion to diagnostico', function () {
  var conv = seguimiento.createConversation('conv-steps');
  assert.strictEqual(seguimiento.currentStep(conv).id, 'descubrimiento');
  seguimiento.answerDiscovery(conv, 'sector', 'food');
  assert.strictEqual(seguimiento.currentStep(conv).id, 'investigacion');
  seguimiento.answerDiscovery(conv, 'size', '1');
  seguimiento.answerDiscovery(conv, 'attend', 'solo');
  var last = seguimiento.answerDiscovery(conv, 'volume', 10);
  assert.strictEqual(last, null, 'discovery complete after the 4th answer');
  assert.strictEqual(seguimiento.currentStep(conv).id, 'diagnostico');
});

test('answering a question twice keeps discovery complete, not stuck', function () {
  var conv = seguimiento.createConversation('conv-repeat');
  seguimiento.answerDiscovery(conv, 'sector', 'food');
  seguimiento.answerDiscovery(conv, 'size', '2-5');
  seguimiento.answerDiscovery(conv, 'attend', 'solo');
  seguimiento.answerDiscovery(conv, 'volume', 30);
  var again = seguimiento.answerDiscovery(conv, 'volume', 40);
  assert.strictEqual(again, null);
  assert.strictEqual(conv.answers.volume, 40, 'latest answer wins');
  assert.strictEqual(seguimiento.currentStep(conv).id, 'diagnostico');
});

test('runDiagnosis honours an explicit lead id and lands on the seguimiento step', function () {
  var conv = diagnosedConversation();
  assert.strictEqual(conv.lead.id, 'lead-test');
  assert.strictEqual(conv.stepIndex, 8);
  assert.strictEqual(seguimiento.currentStep(conv).id, 'seguimiento');
  assert.strictEqual(conv.lead.channel, 'web');
  assert.strictEqual(conv.lead.createdBy, 'agent');
});

test('a second diagnosis on the same conversation recomputes from the new answers', function () {
  var conv = diagnosedConversation();
  assert.strictEqual(conv.lead.classification, 'hot');
  conv.answers.volume = 2;
  conv.answers.attend = 'fine';
  seguimiento.runDiagnosis(conv, catalog, 'lead-test-2');
  assert.strictEqual(conv.lead.classification, 'cold');
  assert.strictEqual(conv.microResult.dailyLossUSD, 0, '2 × 5% rounds to 0 missed');
  assert.strictEqual(conv.followup.classification, 'cold');
});

// ── Micro-result edge cases ───────────────────────────────────────────────────

console.log('\nMicro-result edge cases');

test('fractional volume is floored before the loss is computed', function () {
  var micro = seguimiento.computeMicroResult(
    { volume: 7.9, attend: 'solo' }, catalog);
  assert.strictEqual(micro.volume, 7);
  assert.strictEqual(micro.missedPerDay, 3, '7 × 40% = 2.8 → 3');
  assert.strictEqual(micro.dailyLossUSD, 135);
});

test('volume given as a numeric string is accepted', function () {
  var micro = seguimiento.computeMicroResult(
    { volume: '20', attend: 'solo' }, catalog);
  assert.strictEqual(micro.volume, 20);
  assert.strictEqual(micro.dailyLossUSD, 360);
});

test('negative volume is treated as zero, never a negative loss', function () {
  var micro = seguimiento.computeMicroResult(
    { volume: -5, attend: 'solo' }, catalog);
  assert.strictEqual(micro.volume, 0);
  assert.strictEqual(micro.dailyLossUSD, 0);
  assert.strictEqual(micro.monthlyLossUSD, 0);
});

test('monthly loss uses the catalogue working-days value (22)', function () {
  var micro = seguimiento.computeMicroResult(
    { volume: 10, attend: 'solo' }, catalog);
  assert.strictEqual(micro.monthlyLossUSD, micro.dailyLossUSD * 22);
});

// ── Summary ─────────────────────────────────────────────────────────────────

console.log('\n' + PASS + ' passed, ' + FAIL + ' failed.');
process.exit(FAIL ? 1 : 0);
