/**
 * tests/server.test.js
 *
 * Tests for the live-AI backend (Session 5, item 19): the system
 * prompt is built from the catalogue (ground truth), the rule
 * engine produces the micro-result card, and the HTTP endpoints
 * behave (health, diagnostico, seguimiento, seguimientos, and
 * /api/chat answering 503 without a Gemini key — like Aura).
 *
 * The live Gemini call itself is NOT tested here: it needs the
 * free key, which the Supervisor recovers in AI Studio at deploy
 * time (tasks.md item 18). The server is started on an ephemeral
 * port with plain node http — no test framework, no extra deps.
 *
 * Run: node tests/server.test.js
 */

'use strict';

var assert = require('assert');
var http = require('http');
var server = require('../server/server.js');
var catalog = require('../public/js/catalog.js');
var seguimiento = require('../public/js/seguimiento.js');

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
      console.log('     ' + (err && err.message));
      FAIL++;
    }));
  } else {
    console.log('  ✅ ' + description);
    PASS++;
  }
}

// ── System prompt (ground truth) ────────────────────────────────────────────

test('buildSystemPrompt contains the catalogue prices and the never-invent rule', function () {
  var prompt = server.buildSystemPrompt(catalog);
  catalog.listServices().forEach(function (s) {
    assert.ok(prompt.indexOf(s.id) !== -1, 'prompt missing service ' + s.id);
    assert.ok(prompt.indexOf('US$' + s.priceUSD) !== -1, 'prompt missing price of ' + s.id);
  });
  catalog.listOffers().forEach(function (o) {
    assert.ok(prompt.indexOf(o.id) !== -1, 'prompt missing offer ' + o.id);
  });
  assert.ok(prompt.indexOf('Never invent prices') !== -1);
  assert.ok(prompt.indexOf(catalog.BUSINESS.name) !== -1);
  assert.ok(prompt.indexOf('never claim to be human') !== -1);
});

// ── Rule engine on the server ───────────────────────────────────────────────

test('answerWithRules completes discovery and returns the micro-result card', function () {
  var session = { conversation: seguimiento.createConversation('test-1') };
  var reply = null;
  [
    'Tengo un restaurante',
    'Somos 2 personas',
    'Contesto cuando puedo',
    'Recibo unos 30 mensajes al día',
  ].forEach(function (msg) {
    reply = server.answerWithRules(session, msg);
  });
  assert.ok(reply.card, 'expected a micro-result card');
  assert.strictEqual(reply.card.type, 'micro-result');
  assert.strictEqual(reply.card.missedPerDay, 12);
  assert.strictEqual(reply.card.dailyLossUSD, 540);
  assert.strictEqual(reply.card.classification, 'hot');
  assert.strictEqual(reply.card.nextStep, 'proposal');
});

test('answerWithRules answers a catalogue question from the catalogue only', function () {
  var session = { conversation: seguimiento.createConversation('test-2') };
  var reply = server.answerWithRules(session, '¿Cuánto cuesta la limpieza profunda?');
  assert.ok(reply.text.indexOf('189') !== -1, 'expected the demo price US$189, got: ' + reply.text);
});

// ── HTTP helpers ────────────────────────────────────────────────────────────

function request(port, method, path, body) {
  return new Promise(function (resolve, reject) {
    var payload = body ? JSON.stringify(body) : null;
    var req = http.request({
      host: '127.0.0.1', port: port, path: path, method: method,
      headers: payload
        ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
        : {},
    }, function (res) {
      var chunks = '';
      res.on('data', function (c) { chunks += c; });
      res.on('end', function () {
        var parsed = null;
        try { parsed = JSON.parse(chunks); } catch (e) { parsed = null; }
        resolve({ status: res.statusCode, body: parsed, raw: chunks });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

var FULL_ANSWERS = { sector: 'food', size: '2-5', attend: 'solo', volume: 30 };

function startServer() {
  return new Promise(function (resolve, reject) {
    var srv = server.listen(0, '127.0.0.1', function () {
      resolve({ srv: srv, port: srv.address().port });
    });
    srv.on('error', reject);
  });
}

// ── HTTP tests (run after the server starts) ────────────────────────────────

var httpTests = startServer().then(function (started) {
  var port = started.port;
  var chain = Promise.resolve();

  function httpTest(description, fn) {
    chain = chain.then(function () { return fn(port); }).then(function () {
      console.log('  ✅ ' + description);
      PASS++;
    }).catch(function (err) {
      console.log('  ❌ ' + description);
      console.log('     ' + (err && err.message));
      FAIL++;
    });
  }

  httpTest('GET /api/health reports ok and gemini=false without a key', function (p) {
    return request(p, 'GET', '/api/health').then(function (r) {
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.body.status, 'ok');
      assert.strictEqual(r.body.gemini, false);
    });
  });

  httpTest('POST /api/chat answers 503 without a Gemini key (like Aura)', function (p) {
    return request(p, 'POST', '/api/chat', { message: 'Hola' }).then(function (r) {
      assert.strictEqual(r.status, 503);
      assert.ok(r.body.error);
    });
  });

  httpTest('POST /api/chat answers 400 without a message', function (p) {
    return request(p, 'POST', '/api/chat', {}).then(function (r) {
      assert.strictEqual(r.status, 400);
    });
  });

  httpTest('POST /api/diagnostico returns lead + micro-result for full answers', function (p) {
    return request(p, 'POST', '/api/diagnostico', { answers: FULL_ANSWERS }).then(function (r) {
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.body.lead.classification, 'hot');
      assert.strictEqual(r.body.lead.nextStep, 'proposal');
      assert.strictEqual(r.body.microResult.missedPerDay, 12);
      assert.strictEqual(r.body.microResult.dailyLossUSD, 540);
      assert.ok(r.body.followup && r.body.followup.dueDate);
    });
  });

  httpTest('POST /api/diagnostico answers 400 on incomplete answers', function (p) {
    return request(p, 'POST', '/api/diagnostico', { answers: { sector: 'food' } }).then(function (r) {
      assert.strictEqual(r.status, 400);
    });
  });

  httpTest('GET /api/seguimientos returns the 2 seeded pending follow-ups', function (p) {
    return request(p, 'GET', '/api/seguimientos').then(function (r) {
      assert.strictEqual(r.status, 200);
      assert.ok(Array.isArray(r.body.followups));
      assert.strictEqual(r.body.followups.length, 2);
      r.body.followups.forEach(function (f) {
        assert.strictEqual(f.status, 'pending');
        assert.ok(f.dueDate);
      });
    });
  });

  httpTest('POST /api/seguimiento creates a follow-up from answers (201)', function (p) {
    return request(p, 'POST', '/api/seguimiento', { answers: FULL_ANSWERS }).then(function (r) {
      assert.strictEqual(r.status, 201);
      assert.strictEqual(r.body.status, 'pending');
      assert.ok(r.body.dueDate);
      return request(p, 'GET', '/api/seguimientos').then(function (r2) {
        assert.strictEqual(r2.body.followups.length, 3);
      });
    });
  });

  httpTest('POST /api/seguimiento answers 400 without lead or answers', function (p) {
    return request(p, 'POST', '/api/seguimiento', {}).then(function (r) {
      assert.strictEqual(r.status, 400);
    });
  });

  return chain.then(function () {
    started.srv.close();
  });
});
pendingTests.push(httpTests);

// ── Summary ─────────────────────────────────────────────────────────────────

Promise.all(pendingTests).then(function () {
  console.log('\n' + PASS + ' passed, ' + FAIL + ' failed');
  process.exit(FAIL === 0 ? 0 : 1);
});
