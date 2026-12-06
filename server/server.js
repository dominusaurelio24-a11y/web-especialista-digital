/**
 * server.js — Comercial backend (DOM-06, Session 5)
 *
 * Same pattern as Aura (specialist #1): Node + Express, static
 * frontend served from ../public, Gemini free tier via
 * GEMINI_API_KEY from process.env (server/.env, never committed,
 * never sent to the browser).
 *
 * Routes:
 *   POST /api/chat        — live-AI chat; returns { text, card, intent, lang, via }
 *   POST /api/diagnostico — discovery answers in, diagnosis + micro-result out
 *   POST /api/seguimiento — create a follow-up (validated against seguimiento.js)
 *   GET  /api/seguimientos — pending follow-ups (seeded demo data + created)
 *   GET  /api/health      — { status, gemini, model }
 *
 * How /api/chat works: the rule-based agent (agent.js) advances
 * the conversation state first — discovery answers, diagnosis,
 * micro-result card, classification — so every number in the
 * reply comes from seguimiento.js, never from the model. Gemini
 * then answers the visitor in their language, guided by the
 * rule engine's draft and the catalogue as ground truth. If
 * Gemini is not configured the endpoint answers 503 (like Aura)
 * and the frontend falls back to the rule-based agent silently,
 * so the demo never breaks. If the Gemini call itself fails the
 * endpoint answers 502 for the same reason.
 *
 * The Gemini model is GEMINI_MODEL in env (default
 * 'gemini-flash-lite-latest', same as Aura); the Supervisor
 * confirms the exact model at deploy time. Item 18 of tasks.md
 * (one live call to verify the free key) runs at deploy, when
 * the Supervisor recovers «Gemini API Key DOM-06» in AI Studio
 * and sets it in the Render env — the key is never written in
 * the repo, the board or the chat.
 *
 * Run:
 *   cd server && npm install && node server.js
 */

'use strict';

require('dotenv').config();

var express = require('express');
var cors = require('cors');
var path = require('path');
var GoogleGenerativeAI = null;
try {
  GoogleGenerativeAI = require('@google/generative-ai').GoogleGenerativeAI;
} catch (e) {
  // @google/generative-ai not installed (npm install not run yet):
  // the server still starts and serves the rule-based endpoints;
  // /api/chat answers 503 until the dependency is installed.
  console.warn('[Comercial] @google/generative-ai not installed — run npm install in server/');
}

// ── Load shared modules from public/js ─────────────────────────

var catalog = require('../public/js/catalog.js');
var seguimiento = require('../public/js/seguimiento.js');
var agentLib = require('../public/js/agent.js');
var demoDataLib = require('../public/js/demo-data.js');

// ── System prompt (catalogue as ground truth) ──────────────────

function buildSystemPrompt(cat) {
  var services = cat.listServices().map(function (s) {
    return '- ' + s.id + ' | ' + s.name.en + ' | ' + s.name.es +
      ' | from US$' + s.priceUSD + ' | ' + s.durationMin + ' min';
  }).join('\n');
  var offers = cat.listOffers().map(function (o) {
    return '- ' + o.id + ' | ' + o.name.en + ' | ' + o.name.es +
      ' | US$' + o.priceUSD + ' (' + o.priceNote.en + ')';
  }).join('\n');
  var b = cat.BUSINESS;
  return 'You are the AI commercial assistant of ' + b.name +
    ', a home-services business in Miami, FL (demo business).\n\n' +
    'Business details:\n' +
    '- Address: ' + b.address + '\n' +
    '- Phone: ' + b.phone + '\n' +
    '- Hours: ' + cat.HOURS.label.en + '\n\n' +
    'Services (id | name EN | name ES | demo price | duration):\n' + services + '\n\n' +
    'Commercial package offers (id | name EN | name ES | demo price):\n' + offers + '\n\n' +
    'Behaviour rules:\n' +
    '1. Always be warm, professional, and brief (under 120 words).\n' +
    '2. Detect the visitor language (Spanish or English) from their message and reply in the same language.\n' +
    '3. Answer ONLY from the catalogue above and the diagnosis facts given in the conversation context. Never invent prices, hours, availability, testimonials or real-business data. If unsure, say so honestly and offer a human from the team.\n' +
    '4. Never repeat a micro-result number differently from the one in the conversation context — the numbers come from the diagnosis engine, not from you.\n' +
    '5. When the visitor wants a human, say the conversation is flagged and a team member will follow up.\n' +
    '6. Never ask for payment data. This is a demo: no real payments, no real WhatsApp.\n' +
    '7. Say you are the AI assistant when asked; never claim to be human.';
}

// ── Gemini setup ───────────────────────────────────────────────

var GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
var GEMINI_KEY = process.env.GEMINI_API_KEY;
var geminiModel = null;

if (GEMINI_KEY && GoogleGenerativeAI) {
  try {
    var genAI = new GoogleGenerativeAI(GEMINI_KEY);
    geminiModel = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      systemInstruction: buildSystemPrompt(catalog),
    });
    console.log('[Comercial] Gemini model loaded: ' + GEMINI_MODEL);
  } catch (err) {
    console.error('[Comercial] Failed to init Gemini:', err.message);
  }
} else if (!GEMINI_KEY) {
  console.warn('[Comercial] GEMINI_API_KEY not set — /api/chat will return 503');
}

// ── In-memory stores ───────────────────────────────────────────

var _chatSessions = new Map(); // sessionId -> { conversation, geminiHistory, ts }
var SESSION_TTL_MS = 30 * 60 * 1000; // 30 min inactivity

function getChatSession(sessionId) {
  var s = _chatSessions.get(sessionId);
  if (!s) {
    s = { conversation: seguimiento.createConversation(sessionId), geminiHistory: [], ts: Date.now() };
    _chatSessions.set(sessionId, s);
  }
  return s;
}

function saveChatSession(sessionId, session) {
  session.ts = Date.now();
  _chatSessions.set(sessionId, session);
}

setInterval(function () {
  var now = Date.now();
  _chatSessions.forEach(function (s, id) {
    if (now - s.ts > SESSION_TTL_MS) _chatSessions.delete(id);
  });
}, 10 * 60 * 1000).unref();

// Follow-ups: seeded demo data (2 pending) + ones created here.
var _followups = demoDataLib.seedDemoData(new Date()).followups.slice();
var _followupSeq = 100;

function pendingFollowups() {
  return _followups.filter(function (f) { return f.status === 'pending'; });
}

// ── Rule-based answer (state + card) ───────────────────────────
// Runs the shared agent over the stored conversation so the
// discovery flow, the diagnosis and the micro-result card are
// identical to the frontend fallback. Exported for tests.

function answerWithRules(session, message) {
  var ag = agentLib.createAgent(catalog, seguimiento);
  var reply = ag.answer(message, session.conversation);
  return reply; // { intent, lang, text, card, needsHuman, conversation }
}

// ── Express ────────────────────────────────────────────────────

var app = express();
var PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve the public folder so the same Node process can serve the full site.
app.use(express.static(path.join(__dirname, '..', 'public')));

// ── POST /api/chat ─────────────────────────────────────────────

app.post('/api/chat', async function (req, res) {
  var body = req.body || {};
  var message = body.message;
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'message is required' });
  }
  if (!geminiModel) {
    return res.status(503).json({ error: 'AI backend not configured — missing GEMINI_API_KEY' });
  }

  var sid = (typeof body.sessionId === 'string' && body.sessionId) ? body.sessionId : 'default';
  var session = getChatSession(sid);

  // 1. Rule engine first: advances discovery/diagnosis state and
  //    produces the micro-result card (if any) with real numbers.
  var rule = answerWithRules(session, message);

  // 2. Gemini answers, guided by the rule draft + state facts.
  var context = 'Conversation facts (ground truth, do not change the numbers):\n' +
    '- discovery answers so far: ' + JSON.stringify(session.conversation.answers) + '\n' +
    (session.conversation.microResult
      ? '- micro-result: ' + JSON.stringify(session.conversation.microResult) +
        ', classification: ' + session.conversation.lead.classification +
        ', next step: ' + session.conversation.lead.nextStep + '\n'
      : '- diagnosis not complete yet\n') +
    '- rule-engine draft answer (same facts, your language may differ): ' + rule.text + '\n' +
    'Answer the visitor message below in their language, keeping every number and fact above exactly.';
  try {
    var chat = geminiModel.startChat({ history: session.geminiHistory });
    var result = await chat.sendMessage(context + '\n\nVisitor message: ' + message);
    var text = result.response.text().trim() || rule.text;
    session.geminiHistory.push({ role: 'user', parts: [{ text: message }] });
    session.geminiHistory.push({ role: 'model', parts: [{ text: text }] });
    saveChatSession(sid, session);
    return res.json({
      text: text,
      reply: text,
      card: rule.card || null,
      intent: rule.intent,
      lang: rule.lang,
      needsHuman: !!rule.needsHuman,
      via: 'gemini',
    });
  } catch (err) {
    console.error('[Comercial] /api/chat Gemini error:', err.message);
    return res.status(502).json({ error: 'Gemini request failed: ' + err.message });
  }
});

// ── POST /api/diagnostico ──────────────────────────────────────
// Body: { answers: { sector, size, attend, volume } }

app.post('/api/diagnostico', function (req, res) {
  var answers = (req.body || {}).answers;
  if (!answers || typeof answers !== 'object') {
    return res.status(400).json({ error: 'answers is required' });
  }
  var conversation = seguimiento.createConversation();
  var keys = ['sector', 'size', 'attend', 'volume'];
  for (var i = 0; i < keys.length; i++) {
    var q = seguimiento.nextDiscoveryQuestion(conversation);
    if (!q) break;
    var value = answers[q.key];
    if (typeof value === 'undefined' || value === null || value === '') {
      return res.status(400).json({ error: 'missing discovery answer: ' + q.key });
    }
    seguimiento.answerDiscovery(conversation, q.key, value);
  }
  if (seguimiento.nextDiscoveryQuestion(conversation)) {
    return res.status(400).json({ error: 'incomplete discovery answers' });
  }
  var lead = seguimiento.runDiagnosis(conversation, catalog);
  return res.json({
    lead: lead,
    microResult: conversation.microResult,
    followup: conversation.followup,
  });
});

// ── POST /api/seguimiento ──────────────────────────────────────
// Body: { lead: {...} } or { answers: {...} } — creates and
// stores a follow-up validated by seguimiento.js.

app.post('/api/seguimiento', function (req, res) {
  var body = req.body || {};
  var lead = body.lead || null;
  if (!lead && body.answers) {
    var conversation = seguimiento.createConversation();
    var keys = ['sector', 'size', 'attend', 'volume'];
    for (var i = 0; i < keys.length; i++) {
      var q = seguimiento.nextDiscoveryQuestion(conversation);
      if (!q) break;
      if (typeof body.answers[q.key] === 'undefined') {
        return res.status(400).json({ error: 'missing discovery answer: ' + q.key });
      }
      seguimiento.answerDiscovery(conversation, q.key, body.answers[q.key]);
    }
    if (seguimiento.nextDiscoveryQuestion(conversation)) {
      return res.status(400).json({ error: 'incomplete discovery answers' });
    }
    lead = seguimiento.runDiagnosis(conversation, catalog);
  }
  if (!lead || typeof lead !== 'object' || !lead.id) {
    return res.status(400).json({ error: 'lead (with id) or answers is required' });
  }
  var followup = seguimiento.createFollowup(lead);
  followup.id = 'fu-' + (_followupSeq++);
  _followups.push(followup);
  return res.status(201).json(followup);
});

// ── GET /api/seguimientos ──────────────────────────────────────

app.get('/api/seguimientos', function (_req, res) {
  return res.json({ followups: pendingFollowups() });
});

// ── GET /api/health ────────────────────────────────────────────

app.get('/api/health', function (_req, res) {
  res.json({
    status: 'ok',
    gemini: !!geminiModel,
    model: geminiModel ? GEMINI_MODEL : null,
  });
});

// ── Start ──────────────────────────────────────────────────────

if (require.main === module) {
  app.listen(PORT, function () {
    console.log('[Comercial] Server listening on http://localhost:' + PORT);
    if (!geminiModel) {
      console.warn('[Comercial] WARNING: Gemini not configured. Add GEMINI_API_KEY to server/.env');
    }
  });
}

module.exports = app;
module.exports.buildSystemPrompt = buildSystemPrompt;
module.exports.answerWithRules = answerWithRules;
module.exports.pendingFollowups = pendingFollowups;
module.exports.GEMINI_MODEL = GEMINI_MODEL;
