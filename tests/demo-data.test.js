/**
 * tests/demo-data.test.js
 *
 * Unit tests for the operator dashboard seed data (Session 4):
 * 3 conversations today (1 hot lead with follow-up due tomorrow,
 * 1 warm lead, 1 "needs human"), 2 pending follow-ups and 1
 * simulated WhatsApp thread — all numbers computed by the real
 * flow, never hard-coded.
 *
 * Also covers the dashboard view model (buildDashboardModel) and
 * the human-reply operator action.
 *
 * Run: node tests/demo-data.test.js
 */

'use strict';

var assert      = require('assert');
var catalog     = require('../public/js/catalog.js');
var seguimiento = require('../public/js/seguimiento.js');
var agentLib    = require('../public/js/agent.js');
var demoData    = require('../public/js/demo-data.js');
var dashboard   = require('../public/js/dashboard.js');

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

// Saturday 6 Dec 2026, 09:50 Bogotá — the day Session 4 runs.
// Next business day after Saturday is Monday (Sunday is closed).
var SEED_NOW = new Date(2026, 11, 6, 9, 50, 0);

function seed() {
  return demoData.seedDemoData(SEED_NOW);
}

// ── Seed shape ─────────────────────────────────────────────────────────────

console.log('\nDemo data — seed shape');

test('seed has 3 conversations, 2 pending follow-ups, 1 WhatsApp thread', function () {
  var data = seed();
  assert.strictEqual(data.conversations.length, 3);
  assert.strictEqual(data.followups.length, 2);
  assert.strictEqual(data.whatsappThreads.length, 1);
  assert.strictEqual(demoData.pendingFollowups(data).length, 2);
  data.followups.forEach(function (f) {
    assert.strictEqual(f.status, 'pending');
  });
});

test('follow-ups are due the next business day (Monday 7 Dec, 9:00)', function () {
  var data = seed();
  data.followups.forEach(function (f) {
    var due = new Date(f.dueDate);
    assert.strictEqual(due.getFullYear(), 2026);
    assert.strictEqual(due.getMonth(), 11);
    assert.strictEqual(due.getDate(), 7);
    assert.strictEqual(due.getDay(), 1); // Monday, not Sunday
    assert.strictEqual(due.getHours(), 9);
  });
});

// ── Hot lead ───────────────────────────────────────────────────────────────

console.log('\nDemo data — hot lead');

test('hot lead: 30/day × 40% missed = 12 missed, US$540/day, hot, proposal', function () {
  var data = seed();
  var hot = data.conversations[0];
  assert.strictEqual(hot.lead.classification, 'hot');
  assert.strictEqual(hot.lead.nextStep, 'proposal');
  assert.strictEqual(hot.lead.volumePerDay, 30);
  assert.strictEqual(hot.state.microResult.missedPerDay, 12);
  assert.strictEqual(hot.state.microResult.dailyLossUSD, 540);
  assert.strictEqual(hot.state.microResult.monthlyLossUSD, 11880);
  assert.ok(hot.followup, 'hot lead has a follow-up');
  assert.strictEqual(hot.followup.leadId, hot.lead.id);
});

// ── Warm lead ──────────────────────────────────────────────────────────────

console.log('\nDemo data — warm lead');

test('warm lead: 12/day × 35% missed = 4 missed, US$180/day, warm, call', function () {
  var data = seed();
  var warm = data.conversations[1];
  assert.strictEqual(warm.lead.classification, 'warm');
  assert.strictEqual(warm.lead.nextStep, 'call');
  assert.strictEqual(warm.lead.volumePerDay, 12);
  assert.strictEqual(warm.state.microResult.missedPerDay, 4);
  assert.strictEqual(warm.state.microResult.dailyLossUSD, 180);
  assert.ok(warm.followup, 'warm lead has a follow-up');
});

// ── Needs human ────────────────────────────────────────────────────────────

console.log('\nDemo data — needs-human conversation');

test('third conversation needs a human: honest answer, escalated', function () {
  var data = seed();
  var human = data.conversations[2];
  assert.strictEqual(human.needsHuman, true);
  assert.strictEqual(human.state.needsHuman, true);
  assert.strictEqual(human.lead, null);
  assert.strictEqual(demoData.needsHumanQueue(data).length, 1);
  assert.strictEqual(demoData.needsHumanQueue(data)[0].id, human.id);
  // The agent's reply says it does not know (no invented answer).
  var agentMsg = human.messages[human.messages.length - 1];
  assert.strictEqual(agentMsg.role, 'agent');
  assert.ok(/no lo sé|no lo se/i.test(agentMsg.text) || /no sé/i.test(agentMsg.text));
});

// ── WhatsApp demo thread ───────────────────────────────────────────────────

console.log('\nDemo data — simulated WhatsApp thread');

test('WhatsApp thread is labelled demo mode and uses the same agent', function () {
  var data = seed();
  var thread = data.whatsappThreads[0];
  assert.strictEqual(thread.channel, 'whatsapp-demo');
  assert.ok(thread.demoLabel.es.indexOf('Modo demo') !== -1);
  assert.ok(thread.demoLabel.en.indexOf('Demo mode') !== -1);
  // The agent answered the price question strictly from the catalogue.
  assert.strictEqual(thread.messages.length, 2);
  assert.strictEqual(thread.messages[0].role, 'visitor');
  assert.strictEqual(thread.messages[1].role, 'agent');
  assert.ok(thread.messages[1].text.indexOf('US$189') !== -1);
});

// ── Dashboard view model ───────────────────────────────────────────────────

console.log('\nDashboard — view model');

test('buildDashboardModel puts the needs-human queue first and sorts leads hot first', function () {
  var data = seed();
  var model = dashboard.buildDashboardModel(data);
  assert.strictEqual(model.needsHuman.length, 1);
  assert.deepStrictEqual(
    model.leads.map(function (l) { return l.classification; }),
    ['hot', 'warm']);
  assert.strictEqual(model.followups.length, 2);
  assert.strictEqual(model.whatsappThreads.length, 1);
});

test('leadBadgeClass maps hot/warm/cold to their badge classes', function () {
  assert.strictEqual(dashboard.leadBadgeClass('hot'), 'lead__badge--hot');
  assert.strictEqual(dashboard.leadBadgeClass('warm'), 'lead__badge--warm');
  assert.strictEqual(dashboard.leadBadgeClass('cold'), 'lead__badge--cold');
});

test('formatFollowupDate renders Monday 7 Dec in Spanish and English', function () {
  var due = new Date(2026, 11, 7, 9, 0, 0);
  var es = dashboard.formatFollowupDate(due, 'es');
  var en = dashboard.formatFollowupDate(due, 'en');
  assert.ok(/lunes/i.test(es), es);
  assert.ok(/7/.test(es) && /9:00/.test(es));
  assert.ok(/Monday/i.test(en), en);
});

// ── Human reply ────────────────────────────────────────────────────────────

console.log('\nDashboard — human reply');

test('addHumanReply appends the message and clears the needs-human flag', function () {
  var data = seed();
  var human = data.conversations[2];
  var msg = demoData.addHumanReply(human, 'Te atiendo yo, cuéntame.');
  assert.ok(msg);
  assert.strictEqual(msg.role, 'human');
  assert.strictEqual(human.needsHuman, false);
  assert.strictEqual(human.state.needsHuman, false);
  assert.strictEqual(demoData.needsHumanQueue(data).length, 0);
  assert.strictEqual(human.messages[human.messages.length - 1].role, 'human');
});

test('addHumanReply with an empty message does nothing', function () {
  var data = seed();
  var human = data.conversations[2];
  assert.strictEqual(demoData.addHumanReply(human, '   '), null);
  assert.strictEqual(human.needsHuman, true);
});

// ── No secrets in the seed ─────────────────────────────────────────────────

console.log('\nDemo data — hygiene');

test('seed data contains no API key, token or real contact data', function () {
  var data = seed();
  var blob = JSON.stringify(data);
  assert.ok(!/GEMINI_API_KEY|api[_-]?key|token|sk-/i.test(blob), 'seed must not carry credentials');
  assert.ok(blob.indexOf('555-01') === -1, 'seed must not reuse the catalogue phone');
});

// ── Summary ────────────────────────────────────────────────────────────────

console.log('\n' + PASS + ' passed, ' + FAIL + ' failed');
process.exit(FAIL === 0 ? 0 : 1);
