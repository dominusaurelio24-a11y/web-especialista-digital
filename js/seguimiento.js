/**
 * seguimiento.js — Discovery + diagnosis flow for the Comercial
 *
 * Implements the 11-step commercial flow (DOM-06) as a conversation
 * state machine, the micro-result computation (what the visitor's
 * business loses today by not answering), lead classification
 * (hot / warm / cold), the next-step proposal (audit / call /
 * proposal) and the next-day follow-up.
 *
 * Data comes from the catalogue (public/js/catalog.js) — this file
 * holds no business-specific data, so swapping the catalogue file
 * serves a second business with no code changes.
 *
 * The micro-result is ALWAYS a demo estimate: it is computed from
 * the visitor's own answers and the catalogue's demo conversion
 * value, and must be shown labelled "demo estimate".
 *
 * Used by: browser (script tag), Node backend (require) and tests.
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();               // Node / tests
  } else {
    root.ComercialSeguimiento = factory();    // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  'use strict';

  // ── The 11-step commercial flow (DOM-06) ─────────────────────
  // The chat only shows the steps the visitor reaches; the state
  // machine tracks progress per conversation.
  var FLOW_STEPS = [
    { id: 'descubrimiento',      label: { en: 'Discovery',        es: 'Descubrimiento' } },
    { id: 'investigacion',       label: { en: 'Research',         es: 'Investigación' } },
    { id: 'diagnostico',         label: { en: 'Diagnosis',        es: 'Diagnóstico' } },
    { id: 'priorizacion',        label: { en: 'Prioritisation',   es: 'Priorización' } },
    { id: 'seleccion-oferta',    label: { en: 'Offer selection',  es: 'Selección de oferta' } },
    { id: 'microresultado',      label: { en: 'Micro-result',     es: 'Microresultado' } },
    { id: 'contacto',            label: { en: 'Contact',          es: 'Contacto' } },
    { id: 'clasificacion',       label: { en: 'Classification',   es: 'Clasificación' } },
    { id: 'seguimiento',         label: { en: 'Follow-up',        es: 'Seguimiento' } },
    { id: 'aprendizaje',         label: { en: 'Learning',         es: 'Aprendizaje' } },
    { id: 'optimizacion',        label: { en: 'Optimisation',     es: 'Optimización' } },
  ];

  // ── Discovery questions ──────────────────────────────────────
  // Each question: key in the answers object, text EN/ES, kind.
  // "attend" answers carry the missed-message rate used by the
  // micro-result: share of incoming messages/calls that go
  // unanswered today under that way of attending.
  var DISCOVERY_QUESTIONS = [
    {
      key: 'sector',
      kind: 'choice',
      text: {
        en: 'What kind of business do you run?',
        es: '¿Qué tipo de negocio tienes?',
      },
      options: [
        { value: 'home_services', label: { en: 'Home services',       es: 'Servicios para el hogar' } },
        { value: 'beauty',        label: { en: 'Beauty / wellness',   es: 'Belleza / bienestar' } },
        { value: 'food',          label: { en: 'Food / restaurant',   es: 'Comida / restaurante' } },
        { value: 'retail',        label: { en: 'Retail / shop',       es: 'Tienda / comercio' } },
        { value: 'professional',  label: { en: 'Professional services', es: 'Servicios profesionales' } },
        { value: 'other',         label: { en: 'Other',               es: 'Otro' } },
      ],
    },
    {
      key: 'size',
      kind: 'choice',
      text: {
        en: 'How many people work in your business (including you)?',
        es: '¿Cuántas personas trabajan en tu negocio (incluyéndote)?',
      },
      options: [
        { value: '1',    label: { en: 'Just me',  es: 'Solo yo' } },
        { value: '2-5',  label: { en: '2–5',      es: '2–5' } },
        { value: '6-20', label: { en: '6–20',     es: '6–20' } },
        { value: '20+',  label: { en: 'More than 20', es: 'Más de 20' } },
      ],
    },
    {
      key: 'attend',
      kind: 'choice',
      text: {
        en: 'How do you answer customer messages and calls today?',
        es: '¿Cómo atiendes hoy los mensajes y llamadas de tus clientes?',
      },
      options: [
        { value: 'solo',      missedRate: 0.40, label: { en: 'I answer when I can — many wait', es: 'Contesto cuando puedo, muchos esperan' } },
        { value: 'off_hours', missedRate: 0.35, label: { en: 'Nobody answers outside business hours', es: 'Nadie contesta fuera del horario' } },
        { value: 'no_followup', missedRate: 0.25, label: { en: 'We answer, but nobody follows up', es: 'Contestamos, pero nadie hace seguimiento' } },
        { value: 'fine',      missedRate: 0.05, label: { en: 'We answer almost everything, fast', es: 'Contestamos casi todo, rápido' } },
      ],
    },
    {
      key: 'volume',
      kind: 'number',
      text: {
        en: 'Roughly how many messages or calls do you receive per day?',
        es: '¿Cuántos mensajes o llamadas recibes al día, aproximadamente?',
      },
    },
  ];

  // ── Micro-result ─────────────────────────────────────────────
  // missedPerDay = round(volume × missedRate)
  // dailyLossUSD = missedPerDay × demo conversion value
  // monthlyLossUSD = dailyLossUSD × working days per month
  // Always a DEMO ESTIMATE — never the visitor's real numbers.
  function missedRateFor(attendValue) {
    for (var i = 0; i < DISCOVERY_QUESTIONS.length; i++) {
      var q = DISCOVERY_QUESTIONS[i];
      if (q.key !== 'attend') continue;
      for (var j = 0; j < q.options.length; j++) {
        if (q.options[j].value === attendValue) return q.options[j].missedRate;
      }
    }
    return 0;
  }

  function computeMicroResult(answers, catalog) {
    var volume = Number(answers.volume);
    if (isNaN(volume) || volume < 0) volume = 0;
    volume = Math.floor(volume);
    var rate = missedRateFor(answers.attend);
    var missedPerDay = Math.round(volume * rate);
    var value = catalog.DEMO.conversionValueUSD;
    var dailyLossUSD = missedPerDay * value;
    var monthlyLossUSD = dailyLossUSD * catalog.DEMO.workingDaysPerMonth;
    return {
      volume: volume,
      missedRate: rate,
      missedPerDay: missedPerDay,
      conversionValueUSD: value,
      dailyLossUSD: dailyLossUSD,
      monthlyLossUSD: monthlyLossUSD,
      // The label the UI must show next to these numbers.
      estimateLabel: { en: 'Demo estimate', es: 'Estimación de demo' },
    };
  }

  // ── Lead classification ──────────────────────────────────────
  // hot:  daily loss >= $500/day, or high volume (25+/day) with a
  //       high missed rate (>= 0.30) — big leak even if the daily
  //       figure alone looks moderate.
  // warm: daily loss >= $150/day.
  // cold: anything below that.
  function classifyLead(microResult, answers) {
    if (microResult.dailyLossUSD >= 500) return 'hot';
    if (answers && Number(answers.volume) >= 25 && microResult.missedRate >= 0.30) return 'hot';
    if (microResult.dailyLossUSD >= 150) return 'warm';
    return 'cold';
  }

  // ── Next-step proposal ───────────────────────────────────────
  // hot → proposal (the visitor is losing the most, offer the full
  // package); warm → call; cold → free audit (lowest friction).
  var NEXT_STEP_BY_CLASS = { hot: 'proposal', warm: 'call', cold: 'audit' };

  function proposeNextStep(classification) {
    return NEXT_STEP_BY_CLASS[classification] || 'audit';
  }

  // ── Follow-up (next business day, simulated) ─────────────────
  // The business is closed on Sunday, so a follow-up due "tomorrow"
  // from a Saturday lands on Monday. No real SMS/email is ever sent.
  function nextBusinessDay(fromDate) {
    var d = new Date(fromDate.getTime());
    do {
      d.setDate(d.getDate() + 1);
    } while (d.getDay() === 0); // skip Sunday (closed)
    d.setHours(9, 0, 0, 0);     // reminder ready at 9:00 AM
    return d;
  }

  function createFollowup(lead, now) {
    var base = now ? new Date(now.getTime()) : new Date();
    return {
      id: 'fu-' + Date.now(),
      leadId: lead.id,
      dueDate: nextBusinessDay(base),
      status: 'pending',
      note: {
        en: 'Reminder ready — no real SMS/email is sent (demo).',
        es: 'Recordatorio listo — no se envía SMS ni email real (demo).',
      },
      nextStep: lead.nextStep,
      classification: lead.classification,
    };
  }

  function markFollowupDone(followup) {
    followup.status = 'done';
    return followup;
  }

  // ── Conversation state machine ───────────────────────────────
  function createConversation(id) {
    return {
      id: id || ('conv-' + Date.now()),
      stepIndex: 0,              // index into FLOW_STEPS
      answers: {},               // sector, size, attend, volume
      microResult: null,
      lead: null,
      followup: null,
      needsHuman: false,
    };
  }

  function currentStep(conversation) {
    return FLOW_STEPS[Math.min(conversation.stepIndex, FLOW_STEPS.length - 1)];
  }

  // Record one discovery answer and move the flow forward.
  // Returns the next discovery question, or null when discovery
  // is complete (diagnosis can then be computed).
  function answerDiscovery(conversation, key, value) {
    conversation.answers[key] = value;
    var answered = 0;
    for (var i = 0; i < DISCOVERY_QUESTIONS.length; i++) {
      if (typeof conversation.answers[DISCOVERY_QUESTIONS[i].key] !== 'undefined') answered++;
    }
    // Discovery covers steps 1–2 (descubrimiento, investigación).
    conversation.stepIndex = answered >= DISCOVERY_QUESTIONS.length ? 2 : 1;
    if (answered >= DISCOVERY_QUESTIONS.length) return null;
    return DISCOVERY_QUESTIONS[answered];
  }

  function nextDiscoveryQuestion(conversation) {
    for (var i = 0; i < DISCOVERY_QUESTIONS.length; i++) {
      if (typeof conversation.answers[DISCOVERY_QUESTIONS[i].key] === 'undefined') {
        return DISCOVERY_QUESTIONS[i];
      }
    }
    return null;
  }

  // Run the diagnosis once discovery is complete: micro-result,
  // classification, next step and follow-up. Moves the flow to
  // the seguimiento step (index 8).
  function runDiagnosis(conversation, catalog, leadId) {
    var micro = computeMicroResult(conversation.answers, catalog);
    var classification = classifyLead(micro, conversation.answers);
    var nextStep = proposeNextStep(classification);
    conversation.microResult = micro;
    conversation.lead = {
      id: leadId || ('lead-' + Date.now()),
      sector: conversation.answers.sector,
      size: conversation.answers.size,
      volumePerDay: micro.volume,
      classification: classification,
      nextStep: nextStep,
      channel: 'web',
      createdBy: 'agent',
    };
    conversation.followup = createFollowup(conversation.lead);
    conversation.stepIndex = 8; // seguimiento
    return conversation.lead;
  }

  function escalateToHuman(conversation) {
    conversation.needsHuman = true;
    return conversation;
  }

  return {
    FLOW_STEPS: FLOW_STEPS,
    DISCOVERY_QUESTIONS: DISCOVERY_QUESTIONS,
    missedRateFor: missedRateFor,
    computeMicroResult: computeMicroResult,
    classifyLead: classifyLead,
    proposeNextStep: proposeNextStep,
    nextBusinessDay: nextBusinessDay,
    createFollowup: createFollowup,
    markFollowupDone: markFollowupDone,
    createConversation: createConversation,
    currentStep: currentStep,
    answerDiscovery: answerDiscovery,
    nextDiscoveryQuestion: nextDiscoveryQuestion,
    runDiagnosis: runDiagnosis,
    escalateToHuman: escalateToHuman,
  };
}));
