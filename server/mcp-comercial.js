/**
 * mcp-comercial.js — MCP server for the Comercial (DOM-06, Session 5)
 *
 * stdio JSON-RPC 2.0 server (MCP protocol 2024-11-05), no external
 * dependencies — same read-only tools registered in
 * .kiro/settings/mcp.json as `comercial-catalogue`:
 *
 *   list_offers    — the 3 demo offers of the commercial package
 *   list_followups — pending follow-ups (seeded demo data)
 *
 * Both tools read the SAME catalogue and follow-up logic as the
 * backend (catalog.js, seguimiento.js, demo-data.js), so the MCP
 * panel verifies the catalogue without reading the code. Read-only:
 * no tool writes, books or contacts anything.
 *
 * Protocol: newline-delimited JSON on stdin, responses on stdout,
 * logs on stderr only. Handles initialize, notifications/initialized,
 * tools/list and tools/call; unknown methods → -32601, unknown
 * tools → -32602, malformed JSON → -32700.
 *
 * Run (stdio):
 *   node server/mcp-comercial.js
 *
 * Smoke test:
 *   printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"smoke","version":"0"}}}' \
 *     '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
 *     '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_offers","arguments":{}}}' \
 *     | node server/mcp-comercial.js
 */

'use strict';

var catalog = require('../public/js/catalog.js');
var demoDataLib = require('../public/js/demo-data.js');

var PROTOCOL_VERSION = '2024-11-05';
var SERVER_INFO = { name: 'comercial-catalogue', version: '1.0.0' };

// ── Tools (pure, exported for tests) ───────────────────────────

function listOffers() {
  return catalog.listOffers().map(function (o) {
    return {
      id: o.id,
      name: o.name,
      priceUSD: o.priceUSD,
      priceNote: o.priceNote,
      description: o.description || null,
    };
  });
}

function listFollowups() {
  var data = demoDataLib.seedDemoData(new Date());
  return demoDataLib.pendingFollowups(data).map(function (f) {
    return {
      id: f.id,
      leadId: f.leadId,
      dueDate: f.dueDate,
      status: f.status,
      note: f.note || null,
    };
  });
}

var TOOLS = {
  list_offers: {
    name: 'list_offers',
    description: 'List the 3 demo offers of the commercial package (Soluciones Hogar Miami) with demo prices. Read-only.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: listOffers,
  },
  list_followups: {
    name: 'list_followups',
    description: 'List pending follow-ups from the seeded demo data (next business day, simulated — no real message is sent). Read-only.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: listFollowups,
  },
};

function callTool(name, args) {
  var tool = TOOLS[name];
  if (!tool) {
    var err = new Error('Unknown tool: ' + name);
    err.code = -32602;
    throw err;
  }
  if (args && typeof args !== 'object') {
    var argErr = new Error('arguments must be an object');
    argErr.code = -32602;
    throw argErr;
  }
  return tool.run(args || {});
}

// ── JSON-RPC dispatch (pure, exported for tests) ───────────────

function handleRequest(req) {
  if (!req || typeof req !== 'object' || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return { jsonrpc: '2.0', id: (req && typeof req.id !== 'undefined') ? req.id : null,
             error: { code: -32600, message: 'Invalid Request' } };
  }
  var isNotification = typeof req.id === 'undefined';
  var result = null;
  try {
    switch (req.method) {
      case 'initialize': {
        var clientVersion = (req.params && req.params.protocolVersion) || PROTOCOL_VERSION;
        result = {
          protocolVersion: clientVersion,
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        };
        break;
      }
      case 'notifications/initialized':
      case 'notifications/cancelled':
        return null; // notification: no response
      case 'tools/list':
        result = {
          tools: Object.keys(TOOLS).map(function (name) {
            return {
              name: TOOLS[name].name,
              description: TOOLS[name].description,
              inputSchema: TOOLS[name].inputSchema,
            };
          }),
        };
        break;
      case 'tools/call': {
        var params = req.params || {};
        var output = callTool(params.name, params.arguments);
        result = {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          structuredContent: { result: output },
        };
        break;
      }
      default:
        if (isNotification) return null;
        return { jsonrpc: '2.0', id: req.id,
                 error: { code: -32601, message: 'Method not found: ' + req.method } };
    }
  } catch (err) {
    if (isNotification) return null;
    return { jsonrpc: '2.0', id: req.id,
             error: { code: err.code || -32603, message: err.message || 'Internal error' } };
  }
  if (isNotification) return null;
  return { jsonrpc: '2.0', id: req.id, result: result };
}

// ── stdio loop ─────────────────────────────────────────────────

function main() {
  var buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', function (chunk) {
    buffer += chunk;
    var idx;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      var line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      var req = null;
      var response = null;
      try {
        req = JSON.parse(line);
      } catch (e) {
        response = { jsonrpc: '2.0', id: null,
                     error: { code: -32700, message: 'Parse error' } };
      }
      if (req !== null) response = handleRequest(req);
      if (response) process.stdout.write(JSON.stringify(response) + '\n');
    }
  });
  process.stdin.on('end', function () { process.exit(0); });
}

if (require.main === module) main();

module.exports = {
  PROTOCOL_VERSION: PROTOCOL_VERSION,
  SERVER_INFO: SERVER_INFO,
  TOOLS: TOOLS,
  listOffers: listOffers,
  listFollowups: listFollowups,
  callTool: callTool,
  handleRequest: handleRequest,
};
