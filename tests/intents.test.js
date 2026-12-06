/**
 * tests/intents.test.js
 *
 * Unit tests for the rule-based agent (Session 3): intent detection
 * (20 sample messages EN/ES), language detection, the discovery
 * conversation flow, the micro-result card, catalogue lookup answers
 * and the honest "I don't know" + human offer.
 *
 * Run: node tests/intents.test.js
 */

'use strict';

var assert      = require('assert');
var catalog     = require('../public/js/catalog.js');
var seguimiento = require('../public/js/seguimiento.js');
var agent       = require('../public/js/agent.js');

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

function intentOf(text) {
  return agent.detectIntent(text).intent;
}

// ── 20 sample messages (10 ES + 10 EN), one per intent ───────────────────────

var SAMPLES = [
  // Spanish
  ['Quiero hablar con un humano', 'human'],
  ['¿Cuánto estoy perdiendo por no contestar?', 'microresultado'],
  ['¿Cuál es el siguiente paso?', 'siguiente-paso'],
  ['¿Cuándo es mi seguimiento?', 'seguimiento'],
  ['¿Cómo clasifican mi negocio?', 'clasificar'],
  ['Quiero un diagnóstico de mi negocio', 'diagnosticar'],
  ['¿Qué servicios ofrecen?', 'descubrir'],
  ['¿Cuál es la capital de Francia?', 'other'],
  ['¿Cuánto cuesta la limpieza profunda?', 'descubrir'],
  ['Necesito una auditoría gratuita', 'siguiente-paso'],
  // English
  ['I want to talk to a human', 'human'],
  ['How much am I losing every day?', 'microresultado'],
  ["What's the next step?", 'siguiente-paso'],
  ['Will you remind me tomorrow?', 'seguimiento'],
  ['Am I a hot lead?', 'clasificar'],
  ['Can you diagnose my business?', 'diagnosticar'],
  ['How does it work?', 'descubrir'],
  ['What is the weather like today?', 'other'],
  ['What are your opening hours?', 'descubrir'],
  ['I would like the free audit', 'siguiente-paso'],
];

console.log('\nIntent detection — 20 sample messages EN/ES');

SAMPLES.forEach(function (sample, i) {
  test('[' + (i + 1) + '/20] "' + sample[0] + '" → ' + sample[1], function () {
    assert.strictEqual(intentOf(sample[0]), sample[1]);
  });
});

test('exactly 20 sample messages are tested', function () {
  assert.strictEqual(SAMPLES.length, 20);
});

test('all 8 intents are covered by the samples', function () {
  var covered = {};
  SAMPLES.forEach(function (s) { covered[s[1]] = true; });
  agent.INTENTS.forEach(function (intent) {
    assert.ok(covered[intent], intent + ' not covered by samples');
  });
});

// ── Language detection ────────────────────────────────────────────────────────

console.log('\nLanguage detection');

test('Spanish question is detected as es', function () {
  assert.strictEqual(agent.detectLanguage('¿Qué servicios ofrecen?'), 'es');
  assert.strictEqual(agent.detectLanguage('Quiero un diagnóstico de mi negocio'), 'es');
  assert.strictEqual(agent.detectLanguage('¿Cuánto cuesta la limpieza profunda?'), 'es');
});

test('English question is detected as en', function () {
  assert.strictEqual(agent.detectLanguage('What are your opening hours?'), 'en');
  assert.strictEqual(agent.detectLanguage('How much am I losing every day?'), 'en');
  assert.strictEqual(agent.detectLanguage('I want to talk to a human'), 'en');
});

// ── Agent flow ────────────────────────────────────────────────────────────────

function newAgent() {
  return agent.createAgent(catalog, seguimiento);
}

function runDiscovery(a, conv) {
  // sector → size → attend → volume (20 msgs/day, "when I can")
  var r1 = a.answer('Tengo un negocio de servicios para el hogar', conv);
  assert.strictEqual(r1.intent, 'descubrir');
  var r2 = a.answer('Somos 2 a 5 personas', conv);
  var r3 = a.answer('Contesto cuando puedo', conv);
  var r4 = a.answer('Recibo unos 20 mensajes al día', conv);
  assert.ok(r4.card, 'diagnosis must produce a micro-result card');
  return r4;
}

console.log('\nRule-based agent — conversation flow');

test('greeting is in the visitor language and names the business', function () {
  var a = newAgent();
  assert.ok(a.greeting('es').indexOf('Soluciones Hogar Miami') !== -1);
  assert.ok(a.greeting('es').indexOf('¡Hola!') === 0);
  assert.ok(a.greeting('en').indexOf('Hi!') === 0);
});

test('full discovery flow ends in a micro-result card (hot lead)', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-1');
  var last = runDiscovery(a, conv);
  // 20 msgs/day × 40% missed = 8 missed × US$45 = US$360/day → hot (>= 500? no)
  // 360/day is warm; volume 20 < 25 so not hot by the volume rule.
  assert.strictEqual(last.card.type, 'micro-result');
  assert.strictEqual(last.card.missedPerDay, 8);
  assert.strictEqual(last.card.dailyLossUSD, 360);
  assert.strictEqual(last.card.monthlyLossUSD, 7920);
  assert.strictEqual(last.card.classification, 'warm');
  assert.strictEqual(last.card.nextStep, 'call');
  assert.strictEqual(last.lang, 'es');
  assert.ok(last.text.indexOf('Estimación de demo') !== -1, 'card text must label the demo estimate');
  assert.ok(conv.followup, 'follow-up must be scheduled');
  assert.strictEqual(conv.followup.status, 'pending');
});

test('hot lead: high volume with a high missed rate', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-2');
  a.answer('Quiero empezar', conv);
  a.answer('Mi negocio es una tienda', conv);
  a.answer('Somos más de 20', conv);
  a.answer('Nadie contesta fuera del horario', conv);
  var last = a.answer('Recibo 30 mensajes al día', conv);
  assert.strictEqual(last.card.classification, 'hot');
  assert.strictEqual(last.card.nextStep, 'proposal');
  assert.strictEqual(last.card.missedPerDay, 11); // round(30 × 0.35)
  assert.strictEqual(last.card.dailyLossUSD, 495);
});

test('asking for the micro-result after diagnosis shows the same card', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-3');
  runDiscovery(a, conv);
  var again = a.answer('¿Cuánto estoy perdiendo?', conv);
  assert.strictEqual(again.intent, 'microresultado');
  assert.ok(again.card);
  assert.strictEqual(again.card.dailyLossUSD, 360);
});

test('asking for the next step after diagnosis names the call', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-4');
  runDiscovery(a, conv);
  var next = a.answer('¿Cuál es el siguiente paso?', conv);
  assert.strictEqual(next.intent, 'siguiente-paso');
  assert.ok(next.text.indexOf('llamada') !== -1);
  assert.ok(next.text.indexOf('9:00 AM') !== -1, 'follow-up time must be shown');
});

test('asking about the follow-up reports the scheduled date', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-5');
  runDiscovery(a, conv);
  var fu = a.answer('¿Cuándo es mi seguimiento?', conv);
  assert.strictEqual(fu.intent, 'seguimiento');
  // QA sesión 7: the reply must show the date localized
  // ("lunes, 7 de diciembre"), never the raw Date.toString()
  // ("Mon Dec 07 2026 09:00:00 GMT+0000 ...") inside a Spanish reply.
  var expected = conv.followup.dueDate.toLocaleDateString('es-ES', {
    weekday: 'long', day: 'numeric', month: 'long',
  });
  assert.ok(fu.text.indexOf(expected) !== -1, 'reply must contain ' + expected);
  assert.strictEqual(fu.text.indexOf('GMT'), -1, 'reply must not contain a raw Date string');
});

test('classification question is answered from the diagnosed lead', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-6');
  runDiscovery(a, conv);
  var cl = a.answer('¿Cómo clasifican mi negocio?', conv);
  assert.strictEqual(cl.intent, 'clasificar');
  assert.ok(cl.text.indexOf('warm') !== -1);
});

test('unknown question: honest "I don\'t know" + human offer, marked needs-human', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-7');
  var r = a.answer('¿Cuál es la capital de Francia?', conv);
  assert.strictEqual(r.intent, 'other');
  assert.strictEqual(r.card, null);
  assert.ok(r.text.indexOf('no lo sé') !== -1);
  assert.strictEqual(r.needsHuman, true);
  assert.strictEqual(conv.needsHuman, true);
});

test('human request escalates the conversation', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-8');
  var r = a.answer('I want to talk to a human', conv);
  assert.strictEqual(r.intent, 'human');
  assert.strictEqual(r.needsHuman, true);
  assert.strictEqual(conv.needsHuman, true);
  assert.ok(r.text.indexOf('human') !== -1);
});

test('English visitor gets English replies through the whole flow', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-9');
  var r1 = a.answer('Hi, I run a home services business', conv);
  assert.strictEqual(r1.lang, 'en');
  a.answer('There are 2-5 of us', conv);
  a.answer('I answer when I can', conv);
  var last = a.answer('About 20 messages a day', conv);
  assert.strictEqual(last.lang, 'en');
  assert.ok(last.text.indexOf('Demo estimate') !== -1);
});

// ── Catalogue lookup ──────────────────────────────────────────────────────────

console.log('\nCatalogue lookup — answers come from catalogue data only');

test('price question is answered with the catalogue demo price', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-10');
  var r = a.answer('¿Cuánto cuesta la limpieza profunda?', conv);
  assert.ok(r.text.indexOf('US$189') !== -1, 'deep cleaning demo price is US$189: ' + r.text);
  assert.ok(r.text.indexOf('desde US$189') !== -1);
});

test('a catalogue question mid-discovery is answered, not swallowed as an answer', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-10b');
  var r = a.answer('¿Cuánto cuesta la limpieza profunda?', conv);
  assert.strictEqual(conv.answers.sector, undefined, 'price question must not set the sector answer');
  assert.ok(r.text.indexOf('US$189') !== -1);
  // …and the discovery question is re-asked afterwards.
  assert.ok(r.text.indexOf('¿Qué tipo de negocio tienes?') !== -1);
});

test('question detection: questions vs. statements', function () {
  assert.strictEqual(agent.looksLikeQuestion('¿Qué servicios ofrecen?'), true);
  assert.strictEqual(agent.looksLikeQuestion('What are your opening hours?'), true);
  assert.strictEqual(agent.looksLikeQuestion('Tengo un negocio de servicios para el hogar'), false);
  assert.strictEqual(agent.looksLikeQuestion('Somos 2 a 5 personas'), false);
});

test('hours question is answered with the catalogue hours', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-11');
  var r = a.answer('What are your opening hours?', conv);
  assert.ok(r.text.indexOf('Monday') !== -1);
  assert.ok(r.text.indexOf('8:00 AM') !== -1);
});

test('services question lists the 3 catalogue services with demo prices', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-12');
  var r = a.answer('¿Qué servicios ofrecen?', conv);
  assert.ok(r.text.indexOf('US$89') !== -1);
  assert.ok(r.text.indexOf('US$120') !== -1);
  assert.ok(r.text.indexOf('US$189') !== -1);
});

test('free audit question is answered with US$0 from the catalogue', function () {
  var a = newAgent();
  var conv = seguimiento.createConversation('test-13');
  var r = a.answer('Tell me about the free audit', conv);
  assert.ok(r.text.indexOf('US$0') !== -1);
});

// ── Summary ───────────────────────────────────────────────────────────────────

console.log('\n' + PASS + ' passed, ' + FAIL + ' failed.\n');
process.exit(FAIL === 0 ? 0 : 1);
