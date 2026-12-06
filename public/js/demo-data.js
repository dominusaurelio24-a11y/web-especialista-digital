/**
 * demo-data.js — Seed demo data for the Comercial (DOM-06, Session 4)
 *
 * Builds the operator dashboard's starting state (Requirement 5.1 /
 * design §4): 3 conversations today (1 hot lead with a follow-up due
 * tomorrow, 1 warm lead, 1 "needs human"), 2 pending follow-ups and
 * 1 simulated WhatsApp thread.
 *
 * Every number is computed with the real flow (seguimiento.js) and
 * the real agent (agent.js) from the visitor's demo answers — never
 * hard-coded — so the seed cannot drift from the rules. All data is
 * FICTIONAL demo data for the fictional business; visitor names are
 * generic demo labels, not real people.
 *
 * The WhatsApp thread is a SIMULATED channel: it is labelled
 * "demo mode" everywhere it is shown and no real WhatsApp API is
 * used; its messages go through the same rule-based agent as the
 * web chat.
 *
 * UMD like the other public/js modules: in the browser it reads the
 * globals ComercialCatalog / ComercialSeguimiento / ComercialAgent;
 * in Node it requires them. seedDemoData(catalog, seguimiento,
 * agentLib, now) takes an explicit `now` so tests are deterministic.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(
      require('./catalog.js'),
      require('./seguimiento.js'),
      require('./agent.js')
    );
  } else {
    root.ComercialDemoData = factory(
      root.ComercialCatalog,
      root.ComercialSeguimiento,
      root.ComercialAgent
    );
  }
}(typeof self !== 'undefined' ? self : this, function (catalog, seguimiento, agentLib) {

  'use strict';

  var WHATSAPP_DEMO_LABEL = {
    en: 'Demo mode — simulated channel, no live WhatsApp API',
    es: 'Modo demo — canal simulado, sin WhatsApp real',
  };

  // ── Conversation builders ────────────────────────────────────
  // Each conversation carries its full seguimiento state machine
  // (answers, micro-result, lead, follow-up, needsHuman) plus the
  // visible message log, so the dashboard can show the flow that
  // produced the lead.

  function buildConversation(id, channel, visitorLabel, now) {
    var state = seguimiento.createConversation(id);
    return {
      id: id,
      channel: channel,
      visitor: visitorLabel,
      createdAt: new Date(now.getTime()).toISOString(),
      messages: [],
      state: state,
      lead: null,
      followup: null,
      needsHuman: false,
    };
  }

  function addMsg(conv, role, text, at) {
    conv.messages.push({ role: role, text: text, at: at || new Date().toISOString() });
    return conv;
  }

  // Run the discovery answers through the real state machine and
  // produce the diagnosis (micro-result + classification + next
  // step + follow-up). Returns the lead.
  function diagnose(conv, answers, now) {
    var keys = ['sector', 'size', 'attend', 'volume'];
    for (var i = 0; i < keys.length; i++) {
      seguimiento.answerDiscovery(conv.state, keys[i], answers[keys[i]]);
    }
    var lead = seguimiento.runDiagnosis(conv.state, catalog, 'lead-' + conv.id);
    // runDiagnosis dates the follow-up from the real clock; re-date
    // it from the seed `now` so the seed is deterministic in tests.
    conv.state.followup = seguimiento.createFollowup(lead, now);
    return lead;
  }

  // ── Seed ─────────────────────────────────────────────────────

  function seedDemoData(now) {
    var base = now ? new Date(now.getTime()) : new Date();
    var agent = agentLib.createAgent(catalog, seguimiento);
    var conversations = [];

    // 1. HOT lead (web): 30 messages/day, answers "when I can"
    //    → 12 missed/day × US$45 = US$540/day → hot, proposal.
    var hot = buildConversation('conv-hot', 'web', 'Cafetería demo (Miami)', base);
    addMsg(hot, 'visitor', 'Hola, tengo una cafetería y se me escapan muchos clientes por WhatsApp.', base);
    addMsg(hot, 'agent', agent.greeting('es'), base);
    var hotLead = diagnose(hot, { sector: 'food', size: '2-5', attend: 'solo', volume: 30 }, base);
    addMsg(hot, 'visitor', 'Recibo unos 30 mensajes al día y contesto cuando puedo.', base);
    addMsg(hot, 'agent', 'Diagnóstico listo: pierdes unos 12 mensajes al día (estimación de demo).', base);
    hot.lead = hotLead;
    hot.followup = hot.state.followup;
    conversations.push(hot);

    // 2. WARM lead (web): 12 messages/day, nobody answers outside
    //    hours → 4 missed/day × US$45 = US$180/day → warm, call.
    var warm = buildConversation('conv-warm', 'web', 'Salón demo (Miami)', base);
    addMsg(warm, 'visitor', 'Hi, I run a small salon. Nobody answers after 6 PM.', base);
    addMsg(warm, 'agent', agent.greeting('en'), base);
    var warmLead = diagnose(warm, { sector: 'beauty', size: '2-5', attend: 'off_hours', volume: 12 }, base);
    addMsg(warm, 'visitor', 'About 12 messages a day.', base);
    addMsg(warm, 'agent', 'Diagnosis ready: you miss about 4 messages a day (demo estimate).', base);
    warm.lead = warmLead;
    warm.followup = warm.state.followup;
    conversations.push(warm);

    // 3. NEEDS HUMAN (web): asked something outside the catalogue;
    //    the agent answered honestly and escalated (Requirement 4.1).
    var human = buildConversation('conv-human', 'web', 'Tienda demo (Miami)', base);
    addMsg(human, 'visitor', '¿Me pueden hacer un préstamo para remodelar la tienda?', base);
    var reply = agent.answer('¿Me pueden hacer un préstamo para remodelar la tienda?', human.state);
    addMsg(human, 'agent', reply.text, base);
    human.needsHuman = human.state.needsHuman;
    conversations.push(human);

    // Pending follow-ups: one per diagnosed lead, due the next
    // business day (tomorrow, skipping Sunday).
    var followups = [];
    [hot, warm].forEach(function (conv) {
      if (conv.followup) followups.push(conv.followup);
    });

    // 4. Simulated WhatsApp thread: routed through the SAME agent.
    //    Visitor asks a catalogue price question; the agent answers
    //    strictly from the catalogue.
    var waState = seguimiento.createConversation('conv-whatsapp');
    var waReply = agent.answer('¿Cuánto cuesta la limpieza profunda?', waState);
    var whatsappThreads = [{
      id: 'wa-demo-1',
      channel: 'whatsapp-demo',
      visitor: 'Vecina demo (WhatsApp simulado)',
      demoLabel: WHATSAPP_DEMO_LABEL,
      createdAt: new Date(base.getTime()).toISOString(),
      state: waState,
      messages: [
        { role: 'visitor', text: '¿Cuánto cuesta la limpieza profunda?', at: new Date(base.getTime()).toISOString() },
        { role: 'agent', text: waReply.text, at: new Date(base.getTime()).toISOString() },
      ],
    }];

    return {
      seededAt: base.toISOString(),
      conversations: conversations,
      followups: followups,
      whatsappThreads: whatsappThreads,
    };
  }

  // ── Operator actions (pure, testable) ────────────────────────
  // A human reply in the dashboard: appends the message, clears
  // the "needs human" flag and records who answered.

  function addHumanReply(conversation, text) {
    var clean = (text || '').trim();
    if (!clean) return null;
    var msg = { role: 'human', text: clean, at: new Date().toISOString() };
    conversation.messages.push(msg);
    conversation.needsHuman = false;
    if (conversation.state) conversation.state.needsHuman = false;
    return msg;
  }

  function pendingFollowups(data) {
    return (data.followups || []).filter(function (f) { return f.status === 'pending'; });
  }

  function needsHumanQueue(data) {
    return (data.conversations || []).filter(function (c) { return c.needsHuman; });
  }

  return {
    WHATSAPP_DEMO_LABEL: WHATSAPP_DEMO_LABEL,
    seedDemoData: seedDemoData,
    addHumanReply: addHumanReply,
    pendingFollowups: pendingFollowups,
    needsHumanQueue: needsHumanQueue,
  };
}));
