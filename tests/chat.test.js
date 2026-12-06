/**
 * tests/chat.test.js
 *
 * Unit tests for the chat widget (Session 4): greeting, message
 * history, the micro-result card HTML and the full discovery flow
 * through the widget session (rule-based agent).
 *
 * The DOM mount (mountChatWidget) is not unit-tested here — it
 * needs a browser; the manual QA checklist (tasks.md, Session 7)
 * covers open/close, typing state and history persistence in vivo.
 *
 * Run: node tests/chat.test.js
 */

'use strict';

var assert      = require('assert');
var catalog     = require('../public/js/catalog.js');
var seguimiento = require('../public/js/seguimiento.js');
var agentLib    = require('../public/js/agent.js');
var chat        = require('../public/js/chat.js');

// ── Test runner ───────────────────────────────────────────────────────────────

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
    return;
  }
  console.log('  ✅ ' + description);
  PASS++;
}

function newSession() {
  return chat.createChatSession(catalog, seguimiento, agentLib);
}

// ── Greeting ───────────────────────────────────────────────────────────────

console.log('\nChat widget — greeting');

test('greeting names the business and is bilingual', function () {
  var s = newSession();
  assert.ok(s.greeting('es').indexOf('Soluciones Hogar Miami') !== -1);
  assert.ok(s.greeting('en').indexOf('Soluciones Hogar Miami') !== -1);
  assert.notStrictEqual(s.greeting('es'), s.greeting('en'));
});

test('greet() posts the greeting once and appends it to history', function () {
  var s = newSession();
  assert.strictEqual(s.history.messages.length, 0);
  var first = s.greet('es');
  assert.ok(first);
  assert.strictEqual(s.history.messages.length, 1);
  assert.strictEqual(s.history.messages[0].role, 'agent');
  assert.strictEqual(s.greet('es'), null);
  assert.strictEqual(s.history.messages.length, 1);
});

// ── History ────────────────────────────────────────────────────────────────

console.log('\nChat widget — message history');

test('addMessage appends visitor/agent/human messages in order', function () {
  var h = chat.createHistory();
  chat.addMessage(h, 'visitor', 'Hola');
  chat.addMessage(h, 'agent', '¡Hola!');
  chat.addMessage(h, 'human', 'Te atiendo yo.');
  assert.strictEqual(h.messages.length, 3);
  assert.deepStrictEqual(
    h.messages.map(function (m) { return m.role; }),
    ['visitor', 'agent', 'human']);
  h.messages.forEach(function (m) {
    assert.ok(m.at, 'message needs a timestamp');
  });
});

test('send() with an empty message does nothing', function () {
  var s = newSession();
  assert.strictEqual(s.send('   '), null);
  assert.strictEqual(s.history.messages.length, 0);
});

// ── Full flow through the widget ───────────────────────────────────────────

console.log('\nChat widget — discovery flow through send()');

test('full discovery flow in Spanish returns a micro-result card', function () {
  var s = newSession();
  s.greet('es');
  s.send('Quiero un diagnóstico');
  s.send('Tengo un restaurante');
  s.send('Somos 2 a 5');
  s.send('Contesto cuando puedo');
  var reply = s.send('30 mensajes al día');
  assert.ok(reply, 'expected a reply to the volume answer');
  assert.ok(reply.card, 'expected a micro-result card');
  assert.strictEqual(reply.card.type, 'micro-result');
  assert.strictEqual(reply.card.missedPerDay, 12);
  assert.strictEqual(reply.card.dailyLossUSD, 540);
  assert.strictEqual(reply.card.monthlyLossUSD, 11880);
  assert.strictEqual(reply.card.classification, 'hot');
  assert.strictEqual(reply.card.nextStep, 'proposal');
  assert.strictEqual(reply.card.estimateLabel, 'Estimación de demo');
  // History holds visitor + agent for every turn, plus greeting.
  var last = s.history.messages[s.history.messages.length - 1];
  assert.strictEqual(last.role, 'agent');
  assert.deepStrictEqual(last.card, reply.card);
});

test('a catalogue question is answered without starting discovery', function () {
  var s = newSession();
  var reply = s.send('¿Cuánto cuesta la limpieza profunda?');
  assert.ok(reply.text.indexOf('US$189') !== -1);
  assert.strictEqual(reply.card, null);
  assert.strictEqual(s.history.messages.length, 2);
});

// ── Micro-result card HTML ─────────────────────────────────────────────────

console.log('\nChat widget — micro-result card HTML');

test('card HTML shows the numbers, the estimate label and the classification', function () {
  var card = {
    type: 'micro-result',
    missedPerDay: 12,
    dailyLossUSD: 540,
    monthlyLossUSD: 11880,
    estimateLabel: 'Estimación de demo',
    classification: 'hot',
    nextStep: 'proposal',
  };
  var html = chat.renderMicroResultCardHTML(card, 'es');
  assert.ok(html.indexOf('12') !== -1);
  assert.ok(html.indexOf('$540') !== -1);
  assert.ok(html.indexOf('$11880') !== -1);
  assert.ok(html.indexOf('Estimación de demo') !== -1);
  assert.ok(html.indexOf('hot') !== -1);
  assert.ok(html.indexOf('proposal') !== -1);
});

test('card HTML escapes injected markup in the label', function () {
  var card = {
    type: 'micro-result',
    missedPerDay: 1,
    dailyLossUSD: 45,
    monthlyLossUSD: 990,
    estimateLabel: '<script>alert(1)</script>',
    classification: 'cold',
    nextStep: 'audit',
  };
  var html = chat.renderMicroResultCardHTML(card, 'en');
  assert.ok(html.indexOf('<script>') === -1);
  assert.ok(html.indexOf('&lt;script&gt;') !== -1);
});

// ── Backend attempt (Session 5 wiring point) ───────────────────────────────

console.log('\nChat widget — backend attempt');

test('tryBackendChat returns null without a backend URL', function () {
  return chat.tryBackendChat(null, null, 'Hola', { messages: [] })
    .then(function (result) {
      assert.strictEqual(result, null);
    });
});

test('tryBackendChat returns null when the fetch fails', function () {
  var failingFetch = function () { return Promise.reject(new Error('down')); };
  return chat.tryBackendChat('http://localhost:9', failingFetch, 'Hola', { messages: [] })
    .then(function (result) {
      assert.strictEqual(result, null);
    });
});

test('tryBackendChat returns the backend reply when it answers', function () {
  var okFetch = function () {
    return Promise.resolve({
      ok: true,
      json: function () {
        return Promise.resolve({ text: 'Respuesta en vivo', card: null });
      },
    });
  };
  return chat.tryBackendChat('http://localhost:3000', okFetch, 'Hola', { messages: [] })
    .then(function (result) {
      assert.ok(result);
      assert.strictEqual(result.text, 'Respuesta en vivo');
      assert.strictEqual(result.via, 'backend');
    });
});

// ── Summary ────────────────────────────────────────────────────────────────

Promise.all(pendingTests).then(function () {
  console.log('\n' + PASS + ' passed, ' + FAIL + ' failed');
  process.exit(FAIL === 0 ? 0 : 1);
});
