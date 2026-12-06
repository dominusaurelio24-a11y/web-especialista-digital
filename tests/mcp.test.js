/**
 * tests/mcp.test.js
 *
 * Tests for the MCP server (Session 5, item 21): the read-only
 * tools list_offers / list_followups against the same catalogue
 * and follow-up logic as the backend, the JSON-RPC dispatch, and
 * a live stdio round-trip (initialize → tools/list → tools/call).
 *
 * Run: node tests/mcp.test.js
 */

'use strict';

var assert = require('assert');
var childProcess = require('child_process');
var path = require('path');
var mcp = require('../server/mcp-comercial.js');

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

// ── Pure tool functions ─────────────────────────────────────────────────────

test('list_offers returns the 3 demo offers with demo prices', function () {
  var offers = mcp.listOffers();
  assert.strictEqual(offers.length, 3);
  var ids = offers.map(function (o) { return o.id; }).sort();
  assert.deepStrictEqual(ids, ['audit', 'monthly', 'setup']);
  offers.forEach(function (o) {
    assert.strictEqual(typeof o.priceUSD, 'number');
    assert.ok(o.name.en && o.name.es);
  });
  var audit = offers.filter(function (o) { return o.id === 'audit'; })[0];
  assert.strictEqual(audit.priceUSD, 0);
});

test('list_followups returns the 2 seeded pending follow-ups', function () {
  var followups = mcp.listFollowups();
  assert.strictEqual(followups.length, 2);
  followups.forEach(function (f) {
    assert.strictEqual(f.status, 'pending');
    assert.ok(f.dueDate);
    assert.ok(f.leadId);
  });
});

test('callTool throws -32602 for an unknown tool', function () {
  assert.throws(function () { mcp.callTool('delete_everything', {}); },
    function (err) { return err.code === -32602; });
});

// ── JSON-RPC dispatch ───────────────────────────────────────────────────────

test('handleRequest answers initialize with the protocol version', function () {
  var res = mcp.handleRequest({
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '0' } },
  });
  assert.strictEqual(res.result.protocolVersion, '2024-11-05');
  assert.strictEqual(res.result.serverInfo.name, 'comercial-catalogue');
  assert.ok(res.result.capabilities.tools);
});

test('handleRequest answers tools/list with both tools', function () {
  var res = mcp.handleRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  var names = res.result.tools.map(function (t) { return t.name; }).sort();
  assert.deepStrictEqual(names, ['list_followups', 'list_offers']);
});

test('handleRequest answers tools/call list_offers with JSON content', function () {
  var res = mcp.handleRequest({
    jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'list_offers', arguments: {} },
  });
  assert.ok(res.result.content[0].text.indexOf('audit') !== -1);
  assert.strictEqual(res.result.structuredContent.result.length, 3);
});

test('handleRequest returns -32601 for an unknown method', function () {
  var res = mcp.handleRequest({ jsonrpc: '2.0', id: 4, method: 'resources/list' });
  assert.strictEqual(res.error.code, -32601);
});

test('handleRequest returns -32600 for an invalid request', function () {
  var res = mcp.handleRequest({ method: 'tools/list' });
  assert.strictEqual(res.error.code, -32600);
});

test('handleRequest returns null for a notification', function () {
  var res = mcp.handleRequest({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.strictEqual(res, null);
});

// ── Live stdio round-trip ───────────────────────────────────────────────────

function stdioRoundTrip() {
  return new Promise(function (resolve, reject) {
    var proc = childProcess.spawn('node', [
      path.join(__dirname, '..', 'server', 'mcp-comercial.js'),
    ], { stdio: ['pipe', 'pipe', 'pipe'] });
    var out = '';
    var timer = setTimeout(function () {
      proc.kill();
      reject(new Error('MCP stdio round-trip timed out; got: ' + out));
    }, 10000);
    proc.stdout.on('data', function (chunk) {
      out += chunk.toString();
      var lines = out.split('\n').filter(function (l) { return l.trim(); });
      if (lines.length >= 3) {
        clearTimeout(timer);
        proc.kill();
        try {
          var responses = lines.map(function (l) { return JSON.parse(l); });
          resolve(responses);
        } catch (e) { reject(e); }
      }
    });
    proc.on('error', function (err) { clearTimeout(timer); reject(err); });
    proc.stdin.write(JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '0' } },
    }) + '\n');
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
    proc.stdin.write(JSON.stringify({
      jsonrpc: '2.0', id: 3, method: 'tools/call',
      params: { name: 'list_followups', arguments: {} },
    }) + '\n');
    proc.stdin.end();
  });
}

test('stdio round-trip: initialize, tools/list, tools/call list_followups', function () {
  return stdioRoundTrip().then(function (responses) {
    assert.strictEqual(responses.length, 3);
    assert.strictEqual(responses[0].result.serverInfo.name, 'comercial-catalogue');
    assert.strictEqual(responses[1].result.tools.length, 2);
    var followups = responses[2].result.structuredContent.result;
    assert.strictEqual(followups.length, 2);
    assert.strictEqual(followups[0].status, 'pending');
  });
});

// ── Summary ─────────────────────────────────────────────────────────────────

Promise.all(pendingTests).then(function () {
  console.log('\n' + PASS + ' passed, ' + FAIL + ' failed');
  process.exit(FAIL === 0 ? 0 : 1);
});
