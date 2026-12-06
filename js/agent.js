/**
 * agent.js — Rule-based commercial agent for the Comercial (DOM-06)
 *
 * Session 3: intent detection, the rule-based agent (catalogue lookup
 * + discovery conversation + micro-result card + honest "I don't
 * know" with a human offer) and language detection (reply in the
 * visitor's language).
 *
 * This is the FALLBACK agent (Requirements 7.1–7.2): the live demo
 * MUST answer through Gemini via the backend (Session 5). The
 * rule-based agent only answers when the backend is down, so the
 * demo never breaks. It never invents data: every price, hour,
 * service and offer comes from the catalogue file, and every
 * micro-result number comes from seguimiento.js.
 *
 * Used by: browser (script tag), Node backend (require) and tests.
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();               // Node / tests
  } else {
    root.ComercialAgent = factory();          // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  'use strict';

  // ── Intents ──────────────────────────────────────────────────
  // Priority order breaks ties: an explicit human request always
  // wins, then the most specific commercial intents.
  var INTENTS = [
    'human',
    'microresultado',
    'siguiente-paso',
    'seguimiento',
    'clasificar',
    'diagnosticar',
    'descubrir',
    'other',
  ];

  // Normalise for matching: lowercase, strip accents, collapse
  // whitespace. Matching is accent-insensitive so "diagnóstico"
  // and "diagnostico" both hit.
  function normalize(text) {
    return (text || '')
      .toLowerCase()
      .replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e')
      .replace(/[íìï]/g, 'i').replace(/[óòö]/g, 'o')
      .replace(/[úùü]/g, 'u').replace(/ñ/g, 'n')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Keyword phrases per intent. Phrases (not single words) keep
  // "cuánto pierdo" (microresultado) apart from "cuánto cuesta"
  // (descubrir) and "llamada" (siguiente-paso) apart from the
  // discovery question about how the visitor answers calls.
  var INTENT_KEYWORDS = {
    'human': [
      'hablar con un humano', 'hablar con alguien', 'quiero hablar con',
      'persona real', 'persona de verdad', 'un humano', 'una persona',
      'operador', 'asesor', 'atencion humana', 'atención humana',
      'talk to a human', 'talk to someone', 'real person', 'a human',
      'human please', 'speak to someone', 'speak with someone',
      'operator', 'representative', 'real agent',
    ],
    'microresultado': [
      'cuanto pierdo', 'cuanto estoy perdiendo', 'que pierdo',
      'estoy perdiendo', 'perdidas', 'pérdidas', 'microresultado',
      'micro result', 'micro-result',
      'how much am i losing', 'what am i losing', 'how much do i lose',
      'my losses', 'am i losing money', 'money am i losing',
    ],
    'siguiente-paso': [
      'siguiente paso', 'que sigue', 'qué sigue', 'proximo paso',
      'propuesta', 'proposal', 'auditoria', 'audit',
      'agendar', 'book a call', 'quiero contratar', 'quiero empezar con',
      'what is next', 'whats next', 'next step', 'what happens next',
      'i would like the', 'sign me up', 'lets move forward',
    ],
    'seguimiento': [
      'seguimiento', 'follow up', 'follow-up', 'recordatorio',
      'reminder', 'manana', 'tomorrow', 'me recuerdas', 'remind me',
      'cuando me contactan', 'when will you contact',
      'me van a contactar', 'will you call me back',
    ],
    'clasificar': [
      'clasificacion', 'clasificar', 'clasifica', 'clasifican',
      'clasificado', 'clasificada',
      'classification', 'classify', 'classified', 'hot lead',
      'lead caliente', 'que tipo de lead', 'what kind of lead',
      'prioridad', 'priority', 'am i hot', 'soy hot', 'soy lead',
    ],
    'diagnosticar': [
      'diagnostico', 'diagnosis', 'diagnose', 'diagnosticar',
      'evalua', 'evaluate', 'analiza', 'analyze',
      'analiza mi negocio', 'analyze my business',
      'problema', 'problem', 'revision', 'review my business',
      'chequeo', 'check my business', 'evaluar mi negocio',
    ],
    'descubrir': [
      'servicios', 'services', 'precio', 'price', 'cuanto cuesta',
      'how much does it cost', 'how much is', 'horario', 'hours',
      'open', 'abierto', 'que ofrecen', 'what do you offer',
      'cuentame', 'tell me about', 'como funciona', 'how does it work',
      'quiero empezar', 'i want to start', 'empezar', 'start',
      'hola', 'hello', 'hi', 'buenas', 'que hacen', 'what do you do',
      'donde estan', 'where are you', 'telefono', 'phone number',
      'direccion', 'address', 'ofertas', 'offers',
    ],
  };

  function detectIntent(text) {
    var norm = ' ' + normalize(text) + ' ';
    var best = 'other';
    var bestScore = 0;
    for (var i = 0; i < INTENTS.length; i++) {
      var intent = INTENTS[i];
      if (intent === 'other') continue;
      var keywords = INTENT_KEYWORDS[intent] || [];
      var score = 0;
      for (var j = 0; j < keywords.length; j++) {
        if (norm.indexOf(' ' + keywords[j] + ' ') !== -1 ||
            norm.indexOf(keywords[j]) !== -1 && keywords[j].indexOf(' ') === -1 &&
            new RegExp('(^| )' + keywords[j] + '( |$)').test(norm)) {
          score++;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        best = intent;
      }
    }
    return { intent: best, score: bestScore };
  }

  // ── Language detection ───────────────────────────────────────
  // Spanish signals: inverted punctuation, accented characters and
  // common Spanish words. English signals: common English words.
  // No signal (e.g. a bare number) defaults to English.
  var SPANISH_WORDS = [
    'quiero', 'necesito', 'cuanto', 'cuánto', 'precio', 'gracias',
    'hola', 'tengo', 'negocio', 'servicios', 'horario', 'como',
    'qué', 'que', 'cuando', 'mañana', 'por favor', 'buenas',
    'dias', 'días', 'mi', 'tu', 'usted', 'puedo', 'son', 'estoy',
    'una', 'los', 'las', 'del', 'con', 'para', 'soy',
  ];
  var ENGLISH_WORDS = [
    'the', 'i want', 'my', 'how', 'what', 'please', 'thanks',
    'hello', 'your', 'are', 'you', 'can', 'do', 'does', 'is',
    'we', 'our', 'me', 'am', 'an', 'a', 'to', 'for', 'and',
  ];

  function detectLanguage(text) {
    var raw = text || '';
    if (/[¿¡]/.test(raw)) return 'es';
    if (/[áéíóúñÁÉÍÓÚÑ]/.test(raw)) return 'es';
    var norm = ' ' + normalize(raw) + ' ';
    var esScore = 0;
    var enScore = 0;
    var i;
    for (i = 0; i < SPANISH_WORDS.length; i++) {
      if (norm.indexOf(' ' + SPANISH_WORDS[i] + ' ') !== -1) esScore++;
    }
    for (i = 0; i < ENGLISH_WORDS.length; i++) {
      if (norm.indexOf(' ' + ENGLISH_WORDS[i] + ' ') !== -1 ||
          norm.indexOf(ENGLISH_WORDS[i] + ' ') !== -1 && ENGLISH_WORDS[i].indexOf(' ') !== -1) enScore++;
    }
    if (esScore > enScore) return 'es';
    if (enScore > esScore) return 'en';
    return 'en';
  }

  // ── Question vs. statement ───────────────────────────────────
  // A message with a question mark or a question word is a
  // question to answer (catalogue lookup / intent), NOT a
  // discovery answer — even when it contains a sector word
  // ("¿Cuánto cuesta la limpieza profunda?" asks a price, it
  // does not answer "what kind of business do you run?").
  // Statements ("Tengo un negocio de servicios para el hogar")
  // are tried as discovery answers first.
  // "cuando"/"when" and "que" are NOT in this list on purpose:
  // they appear in plain discovery answers ("Contesto cuando
  // puedo", "I answer when I can") and in statements.
  var QUESTION_WORDS = [
    'cuanto', 'cuesta', 'cual', 'donde', 'por que',
    'what', 'how', 'where', 'why', 'who',
    'can you', 'could you', 'do you', 'is there', 'are there',
    'tell me', 'cuentame',
  ];

  function looksLikeQuestion(text) {
    if (/[?¿]/.test(text || '')) return true;
    var norm = ' ' + normalize(text) + ' ';
    for (var i = 0; i < QUESTION_WORDS.length; i++) {
      if (norm.indexOf(' ' + QUESTION_WORDS[i] + ' ') !== -1) return true;
    }
    return false;
  }

  // ── Reply texts ──────────────────────────────────────────────
  // Every reply exists in EN and ES; the agent always answers in
  // the visitor's detected language (Requirement 2.3).
  var TEXTS = {
    greeting: {
      en: 'Hi! I am the commercial agent of {business}. Tell me about your business and I will show you what you lose today by not answering your customers — or ask me about services, prices and hours.',
      es: '¡Hola! Soy el agente comercial de {business}. Cuéntame de tu negocio y te muestro lo que pierdes hoy por no atender a tus clientes — o pregúntame por servicios, precios y horarios.',
    },
    startDiscovery: {
      en: 'Great — let’s diagnose your business in 4 quick questions. {question}',
      es: 'Perfecto — diagnosticamos tu negocio con 4 preguntas rápidas. {question}',
    },
    needDiscoveryFirst: {
      en: 'To show you your micro-result I first need 4 quick answers about your business. {question}',
      es: 'Para mostrarte tu microresultado primero necesito 4 respuestas rápidas sobre tu negocio. {question}',
    },
    dontKnow: {
      en: 'I don’t know that — I can only answer from the catalogue of {business} (services, demo prices, hours) and the diagnosis of your business. A human from the team can help you with the rest; shall I pass your question to them?',
      es: 'Eso no lo sé — solo puedo responder con el catálogo de {business} (servicios, precios de demo, horarios) y el diagnóstico de tu negocio. Una persona del equipo puede ayudarte con lo demás; ¿le paso tu pregunta?',
    },
    humanEscalation: {
      en: 'Of course — I am passing this conversation to a human from the team. They will reply as soon as possible.',
      es: 'Claro — paso esta conversación a una persona del equipo. Te responderá lo antes posible.',
    },
    microResultIntro: {
      en: 'Here is your micro-result ({label}):',
      es: 'Este es tu microresultado ({label}):',
    },
    microResultLine: {
      en: 'You miss about {missed} messages/calls a day — about ${daily} a day, ${monthly} a month.',
      es: 'Pierdes unos {missed} mensajes/llamadas al día — unos ${daily} al día, ${monthly} al mes.',
    },
    nextStepIntro: {
      en: 'Your next step is the {step}: {detail}',
      es: 'Tu siguiente paso es {step}: {detail}',
    },
    followupScheduled: {
      en: 'I have scheduled a follow-up reminder for {date} at 9:00 AM (simulated — no real SMS or email is sent).',
      es: 'Programé un recordatorio de seguimiento para el {date} a las 9:00 AM (simulado — no se envía SMS ni email real).',
    },
    classificationLine: {
      en: 'Your business is classified as {classification} — {detail}',
      es: 'Tu negocio queda clasificado como {classification} — {detail}',
    },
    followupInfo: {
      en: 'Your follow-up is scheduled for {date} at 9:00 AM (simulated — no real SMS or email is sent). Next step: {step}.',
      es: 'Tu seguimiento está programado para el {date} a las 9:00 AM (simulado — no se envía SMS ni email real). Siguiente paso: {step}.',
    },
    noFollowupYet: {
      en: 'There is no follow-up scheduled yet — it is created once we finish your diagnosis. {question}',
      es: 'Aún no hay seguimiento programado — se crea cuando terminamos tu diagnóstico. {question}',
    },
    nextStepDetail: {
      en: {
        audit: 'a free audit of how you answer today (no cost, demo offer).',
        call: 'a call to go over your diagnosis and the setup offer.',
        proposal: 'a proposal with the full setup + monthly follow-up package.',
      },
      es: {
        audit: 'una auditoría gratuita de cómo atiendes hoy (sin costo, oferta de demo).',
        call: 'una llamada para revisar tu diagnóstico y la oferta de puesta en marcha.',
        proposal: 'una propuesta con el paquete completo de puesta en marcha + seguimiento mensual.',
      },
    },
    classificationDetail: {
      en: {
        hot: 'you are losing the most by not answering — the full package pays for itself fastest.',
        warm: 'there is a real leak to fix — a call is the fastest next step.',
        cold: 'the leak is small today — a free audit shows where to start.',
      },
      es: {
        hot: 'pierdes lo máximo por no atender — el paquete completo se paga solo más rápido.',
        warm: 'hay una fuga real que corregir — una llamada es el siguiente paso más rápido.',
        cold: 'la fuga es pequeña hoy — una auditoría gratuita muestra por dónde empezar.',
      },
    },
    stepName: {
      en: { audit: 'free audit', call: 'call', proposal: 'proposal' },
      es: { audit: 'auditoría gratuita', call: 'llamada', proposal: 'propuesta' },
    },
  };

  function t(key, lang) {
    var entry = TEXTS[key];
    return entry ? (entry[lang] || entry.en) : '';
  }

  function fill(template, vars) {
    return template.replace(/\{(\w+)\}/g, function (_, k) {
      return typeof vars[k] !== 'undefined' ? vars[k] : '{' + k + '}';
    });
  }

  // Follow-up date inside chat replies: localized weekday + day +
  // month, no time (the templates already add "a las 9:00 AM" /
  // "at 9:00 AM"). QA sesión 7: passing the raw Date used to render
  // "Mon Dec 07 2026 09:00:00 GMT+0000 ..." inside Spanish replies.
  function formatFollowupDay(dueDate, lang) {
    var d = dueDate instanceof Date ? dueDate : new Date(dueDate);
    if (isNaN(d.getTime())) return '';
    var locale = lang === 'es' ? 'es-ES' : 'en-US';
    return d.toLocaleDateString(locale, {
      weekday: 'long', day: 'numeric', month: 'long',
    });
  }

  // ── Catalogue lookup ─────────────────────────────────────────
  // Answers price / hours / contact / service questions strictly
  // from catalogue data — never invented (Requirement 2.1).
  function lookupCatalogue(text, catalog, lang) {
    var norm = normalize(text);
    var i, s;
    // Hours
    if (/\b(horario|hours|open|abierto|cuando abren|cierran)\b/.test(norm)) {
      return catalog.HOURS.label[lang] || catalog.HOURS.label.en;
    }
    // Contact / address
    if (/\b(direccion|address|donde estan|where are you|telefono|phone)\b/.test(norm)) {
      var b = catalog.BUSINESS;
      return (lang === 'es'
        ? 'Estamos en ' + b.address + '. Teléfono: ' + b.phone + '.'
        : 'We are at ' + b.address + '. Phone: ' + b.phone + '.');
    }
    // Offers (audit / setup / monthly) by name
    var offers = catalog.listOffers();
    for (i = 0; i < offers.length; i++) {
      var o = offers[i];
      var hay = (o.name.en + ' ' + o.name.es + ' ' + (o.description ? (o.description.en + ' ' + o.description.es) : '')).toLowerCase();
      if (norm.indexOf('auditoria') !== -1 || norm.indexOf('audit') !== -1) {
        var audit = catalog.getOffer('audit');
        if (audit) {
          return lang === 'es'
            ? 'La ' + audit.name.es + ' es gratuita (US$0). ' + audit.description.es
            : 'The ' + audit.name.en + ' is free (US$0). ' + audit.description.en;
        }
      }
      if (hay && (norm.indexOf(o.id) !== -1)) {
        return (lang === 'es' ? o.name.es : o.name.en) + ' — US$' + o.priceUSD +
          (o.description ? ' — ' + (lang === 'es' ? o.description.es : o.description.en) : '');
      }
    }
    // Services by name or id — price is the demo "from" price.
    // Score by distinctive name words; the best-scoring service
    // wins, so "limpieza profunda" does not match "Limpieza del
    // Hogar" on the shared word "limpieza". A tie lists the
    // tied services instead of guessing.
    var services = catalog.listServices();
    var bestService = null;
    var bestScore = 0;
    var tied = [];
    for (i = 0; i < services.length; i++) {
      s = services[i];
      var nameNorm = normalize(s.name.en + ' ' + s.name.es);
      var words = nameNorm.split(' ').filter(function (w) { return w.length > 3; });
      var score = 0;
      if (norm.indexOf(s.id) !== -1) score += 10;
      for (var j = 0; j < words.length; j++) {
        if (norm.indexOf(words[j]) !== -1) score++;
      }
      if (score > bestScore) { bestScore = score; bestService = s; tied = [s]; }
      else if (score === bestScore && score > 0) { tied.push(s); }
    }
    if (bestService && bestScore > 0 && tied.length === 1) {
      s = bestService;
      return (lang === 'es' ? s.name.es : s.name.en) + ' — ' +
        (lang === 'es' ? 'desde US$' + s.priceUSD : 'from US$' + s.priceUSD) +
        ' — ' + (lang === 'es' ? s.description.es : s.description.en);
    }
    if (tied.length > 1) {
      return (lang === 'es' ? 'Tenemos varias opciones de demo:\n' : 'We have several demo options:\n') +
        tied.map(function (sv) {
          return '- ' + (lang === 'es' ? sv.name.es : sv.name.en) +
            ' (' + (lang === 'es' ? 'desde US$' : 'from US$') + sv.priceUSD + ')';
        }).join('\n');
    }
    // "What services / offers do you have" — list them.
    if (/\b(servicios|services|ofertas|offers|que ofrecen|what do you offer)\b/.test(norm)) {
      var lines = services.map(function (sv) {
        return '- ' + (lang === 'es' ? sv.name.es : sv.name.en) +
          ' (' + (lang === 'es' ? 'desde US$' : 'from US$') + sv.priceUSD + ')';
      });
      return (lang === 'es' ? 'Nuestros servicios (precios de demo):\n' : 'Our services (demo prices):\n') +
        lines.join('\n');
    }
    return null;
  }

  // ── Discovery answers from free text ─────────────────────────
  // Maps a visitor message to the value of the pending discovery
  // question, so the chat works without buttons.
  function matchDiscoveryAnswer(text, question) {
    var norm = normalize(text);
    if (question.kind === 'number') {
      var m = norm.match(/(\d+)/);
      return m ? Number(m[1]) : null;
    }
    if (question.key === 'size') {
      if (/\b(solo|just me|alone|only me)\b/.test(norm)) return '1';
      var range = norm.match(/(\d+)\s*(?:-|a|to)\s*(\d+)/);
      if (range) {
        var a = Number(range[1]); var b = Number(range[2]);
        if (a === 2 && b === 5) return '2-5';
        if (a === 6 && b === 20) return '6-20';
      }
      if (/\b(mas de 20|more than 20|20 \+)\b/.test(norm)) return '20+';
      var n = norm.match(/(\d+)/);
      if (n) {
        var v = Number(n[1]);
        if (v <= 1) return '1';
        if (v <= 5) return '2-5';
        if (v <= 20) return '6-20';
        return '20+';
      }
      return null;
    }
    // Choice questions (sector, attend): match by option value or
    // by a distinctive word of the option label (EN/ES).
    for (var i = 0; i < question.options.length; i++) {
      var opt = question.options[i];
      if (norm.indexOf(opt.value.replace('_', ' ')) !== -1) return opt.value;
      var labels = normalize(opt.label.en + ' ' + opt.label.es).split(' ');
      for (var j = 0; j < labels.length; j++) {
        var w = labels[j];
        if (w.length > 3 && norm.indexOf(w) !== -1) return opt.value;
      }
    }
    // Attend shortcuts in plain words.
    if (question.key === 'attend') {
      if (/\b(cuando puedo|when i can|solo|by myself)\b/.test(norm)) return 'solo';
      if (/\b(fuera del horario|outside business hours|after hours|nadie contesta)\b/.test(norm)) return 'off_hours';
      if (/\b(nadie hace seguimiento|no follow|contestamos pero)\b/.test(norm)) return 'no_followup';
      if (/\b(casi todo|almost everything|rapido|fast|todo bien)\b/.test(norm)) return 'fine';
    }
    // Sector shortcuts in plain words.
    if (question.key === 'sector') {
      if (/\b(hogar|home|casa|limpieza|cleaning)\b/.test(norm)) return 'home_services';
      if (/\b(belleza|beauty|bienestar|wellness|salon|spa|unas|nails)\b/.test(norm)) return 'beauty';
      if (/\b(comida|food|restaurante|restaurant|cafe|panaderia)\b/.test(norm)) return 'food';
      if (/\b(tienda|retail|shop|comercio|store)\b/.test(norm)) return 'retail';
      if (/\b(profesional|professional|abogado|consultor|contable)\b/.test(norm)) return 'professional';
      // Auto repair / workshop (second business in the demo: the
      // Taller Mecánico El Pistón catalogue) has no own sector
      // option; it belongs in "other", not in the human queue.
      if (/\b(taller|mecanico|mecanica|auto|carro|vehiculo|reparacion|frenos|llantas)\b/.test(norm)) return 'other';
      if (/\b(otro|other|diferente)\b/.test(norm)) return 'other';
    }
    return null;
  }

  // ── The rule-based agent ─────────────────────────────────────
  // createAgent(catalog, seguimiento) returns an agent whose
  // answer(text, conversation) returns:
  //   { intent, lang, text, card, needsHuman, conversation }
  // card is the micro-result card when one is produced, else null.
  function createAgent(catalog, seg) {
    function greeting(lang) {
      return fill(t('greeting', lang || 'en'), { business: catalog.BUSINESS.name });
    }

    function microResultCard(conversation, lang) {
      var micro = conversation.microResult;
      var card = {
        type: 'micro-result',
        missedPerDay: micro.missedPerDay,
        dailyLossUSD: micro.dailyLossUSD,
        monthlyLossUSD: micro.monthlyLossUSD,
        estimateLabel: micro.estimateLabel[lang] || micro.estimateLabel.en,
        classification: conversation.lead.classification,
        nextStep: conversation.lead.nextStep,
      };
      var lines = [
        fill(t('microResultIntro', lang), { label: card.estimateLabel }),
        fill(t('microResultLine', lang), {
          missed: micro.missedPerDay,
          daily: micro.dailyLossUSD,
          monthly: micro.monthlyLossUSD,
        }),
        fill(t('classificationLine', lang), {
          classification: conversation.lead.classification,
          detail: t('classificationDetail', lang)[conversation.lead.classification],
        }),
        fill(t('nextStepIntro', lang), {
          step: t('stepName', lang)[conversation.lead.nextStep],
          detail: t('nextStepDetail', lang)[conversation.lead.nextStep],
        }),
        fill(t('followupScheduled', lang), { date: formatFollowupDay(conversation.followup.dueDate, lang) }),
      ];
      return { card: card, text: lines.join('\n') };
    }

    function askQuestion(conversation, lang, introKey) {
      var q = seg.nextDiscoveryQuestion(conversation);
      var qText = q ? (q.text[lang] || q.text.en) : '';
      var intro = introKey ? fill(t(introKey, lang), { question: qText }) : qText;
      return { intent: 'descubrir', lang: lang, text: intro, card: null,
               needsHuman: conversation.needsHuman, conversation: conversation };
    }

    function answer(text, conversation) {
      var lang = detectLanguage(text);
      conversation.lang = lang;
      var detected = detectIntent(text);
      var intent = detected.intent;

      // 1. Explicit human request — escalate immediately.
      if (intent === 'human') {
        seg.escalateToHuman(conversation);
        return { intent: intent, lang: lang,
                 text: t('humanEscalation', lang), card: null,
                 needsHuman: true, conversation: conversation };
      }

      // 2. Mid-discovery: a STATEMENT that answers the pending
      //    question advances the flow, whatever its intent.
      //    Questions are answered, not swallowed as answers.
      var pending = seg.nextDiscoveryQuestion(conversation);
      if (pending && !looksLikeQuestion(text)) {
        var value = matchDiscoveryAnswer(text, pending);
        if (value !== null) {
          var next = seg.answerDiscovery(conversation, pending.key, value);
          if (next === null) {
            // Discovery complete → diagnosis + micro-result card.
            seg.runDiagnosis(conversation, catalog);
            var done = microResultCard(conversation, lang);
            return { intent: 'diagnosticar', lang: lang, text: done.text,
                     card: done.card, needsHuman: false, conversation: conversation };
          }
          return { intent: 'descubrir', lang: lang,
                   text: next.text[lang] || next.text.en, card: null,
                   needsHuman: false, conversation: conversation };
        }
        // Not an answer to the pending question — fall through to
        // the intent, then re-ask the question below.
      }

      // 3. Catalogue questions (price, hours, services, offers).
      //    Offer names ("free audit") classify as siguiente-paso,
      //    so the lookup runs for both intents.
      if (intent === 'descubrir' || intent === 'siguiente-paso') {
        var lookedUp = lookupCatalogue(text, catalog, lang);
        if (lookedUp) {
          var suffix = pending
            ? '\n' + (pending.text[lang] || pending.text.en)
            : '';
          return { intent: intent, lang: lang, text: lookedUp + suffix,
                   card: null, needsHuman: conversation.needsHuman,
                   conversation: conversation };
        }
      }

      // 4. Intent handling.
      if (intent === 'descubrir' || intent === 'diagnosticar') {
        if (conversation.lead) {
          var again = microResultCard(conversation, lang);
          return { intent: intent, lang: lang, text: again.text,
                   card: again.card, needsHuman: false, conversation: conversation };
        }
        return askQuestion(conversation, lang,
          Object.keys(conversation.answers).length === 0 ? 'startDiscovery' : null);
      }
      if (intent === 'microresultado') {
        if (conversation.lead) {
          var card = microResultCard(conversation, lang);
          return { intent: intent, lang: lang, text: card.text,
                   card: card.card, needsHuman: false, conversation: conversation };
        }
        return askQuestion(conversation, lang, 'needDiscoveryFirst');
      }
      if (intent === 'siguiente-paso') {
        if (conversation.lead) {
          var step = conversation.lead.nextStep;
          return { intent: intent, lang: lang,
                   text: fill(t('nextStepIntro', lang), {
                     step: t('stepName', lang)[step],
                     detail: t('nextStepDetail', lang)[step],
                   }) + '\n' + fill(t('followupScheduled', lang),
                     { date: formatFollowupDay(conversation.followup.dueDate, lang) }),
                   card: null, needsHuman: false, conversation: conversation };
        }
        return askQuestion(conversation, lang, 'needDiscoveryFirst');
      }
      if (intent === 'seguimiento') {
        if (conversation.followup) {
          return { intent: intent, lang: lang,
                   text: fill(t('followupInfo', lang), {
                     date: formatFollowupDay(conversation.followup.dueDate, lang),
                     step: t('stepName', lang)[conversation.lead.nextStep],
                   }),
                   card: null, needsHuman: false, conversation: conversation };
        }
        return askQuestion(conversation, lang, 'noFollowupYet');
      }
      if (intent === 'clasificar') {
        if (conversation.lead) {
          return { intent: intent, lang: lang,
                   text: fill(t('classificationLine', lang), {
                     classification: conversation.lead.classification,
                     detail: t('classificationDetail', lang)[conversation.lead.classification],
                   }),
                   card: null, needsHuman: false, conversation: conversation };
        }
        return askQuestion(conversation, lang, 'needDiscoveryFirst');
      }

      // 5. Anything else: honest "I don't know" + human offer,
      //    and mark the conversation "needs human" (Requirement 4.1).
      seg.escalateToHuman(conversation);
      return { intent: 'other', lang: lang,
               text: fill(t('dontKnow', lang), { business: catalog.BUSINESS.name }),
               card: null, needsHuman: true, conversation: conversation };
    }

    return {
      greeting: greeting,
      answer: answer,
      detectIntent: detectIntent,
      detectLanguage: detectLanguage,
      matchDiscoveryAnswer: matchDiscoveryAnswer,
      lookupCatalogue: lookupCatalogue,
    };
  }

  return {
    INTENTS: INTENTS,
    detectIntent: detectIntent,
    detectLanguage: detectLanguage,
    looksLikeQuestion: looksLikeQuestion,
    matchDiscoveryAnswer: matchDiscoveryAnswer,
    createAgent: createAgent,
  };
}));
