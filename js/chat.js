/**
 * chat.js — Chat widget for the Comercial (DOM-06, Session 4)
 *
 * The visitor-facing chat: open/close, greeting from the agent,
 * typing state, message history (persisted in localStorage) and the
 * micro-result rendered as a card.
 *
 * The widget prefers the live-AI backend (server.js) when
 * `backendUrl` is set: it tries POST {backendUrl}/api/chat first
 * and falls back to the rule-based agent silently when the
 * backend is unreachable, so the demo never breaks (Session 5).
 * The sessionId keeps the server-side conversation state
 * (discovery answers, diagnosis) across messages.
 *
 * Pure logic (session, card HTML) is DOM-free and unit-tested in
 * tests/chat.test.js. DOM wiring lives in mountChatWidget() and
 * only runs when `document` exists.
 *
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();          // Node / tests
  } else {
    root.ComercialChat = factory();      // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  'use strict';

  // ── Text helpers ─────────────────────────────────────────────

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ── Message history ──────────────────────────────────────────
  // history: { messages: [{ role, text, card, at }] }
  // role: 'visitor' | 'agent' | 'human'

  function createHistory() {
    return { messages: [] };
  }

  function addMessage(history, role, text, card) {
    var msg = {
      role: role,
      text: text || '',
      card: card || null,
      at: new Date().toISOString(),
    };
    history.messages.push(msg);
    return msg;
  }

  // ── Micro-result card ────────────────────────────────────────
  // Renders the card object returned by the agent (type
  // 'micro-result') as HTML. Numbers always come from
  // seguimiento.js; the label is always the demo-estimate label.

  var CARD_LABELS = {
    en: {
      title: 'Your micro-result',
      missed: 'missed messages / day',
      daily: 'lost / day',
      monthly: 'lost / month',
      classification: 'Classification',
      nextStep: 'Next step',
      followup: 'Follow-up',
    },
    es: {
      title: 'Tu microresultado',
      missed: 'mensajes perdidos / día',
      daily: 'perdidos / día',
      monthly: 'perdidos / mes',
      classification: 'Clasificación',
      nextStep: 'Siguiente paso',
      followup: 'Seguimiento',
    },
  };

  function renderMicroResultCardHTML(card, lang) {
    var l = CARD_LABELS[lang] || CARD_LABELS.en;
    var cls = card.classification || '';
    var step = card.nextStep || '';
    return '<div class="chat-card chat-card--micro-result" role="group" ' +
      'aria-label="' + escapeHtml(l.title) + '">' +
      '<div class="chat-card__title">' + escapeHtml(l.title) +
      ' <span class="chat-card__estimate">(' + escapeHtml(card.estimateLabel) + ')</span></div>' +
      '<div class="chat-card__rows">' +
      '<div class="chat-card__row"><span class="chat-card__value">' + card.missedPerDay + '</span>' +
      '<span class="chat-card__label">' + escapeHtml(l.missed) + '</span></div>' +
      '<div class="chat-card__row"><span class="chat-card__value">$' + card.dailyLossUSD + '</span>' +
      '<span class="chat-card__label">' + escapeHtml(l.daily) + '</span></div>' +
      '<div class="chat-card__row"><span class="chat-card__value">$' + card.monthlyLossUSD + '</span>' +
      '<span class="chat-card__label">' + escapeHtml(l.monthly) + '</span></div>' +
      '</div>' +
      '<div class="chat-card__meta">' + escapeHtml(l.classification) + ': <strong>' +
      escapeHtml(cls) + '</strong> · ' + escapeHtml(l.nextStep) + ': <strong>' +
      escapeHtml(step) + '</strong></div>' +
      '</div>';
  }

  // ── Chat session (DOM-free) ──────────────────────────────────
  // createChatSession(catalog, seguimiento, agentLib) returns a
  // session: { history, conversation, agent, greeting(lang),
  // send(text) }. send() appends the visitor message, asks the
  // rule-based agent, appends the reply (with card when the agent
  // produces one) and returns the reply object.

  function createChatSession(catalog, seguimiento, agentLib) {
    var agent = agentLib.createAgent(catalog, seguimiento);
    var conversation = seguimiento.createConversation();
    var history = createHistory();
    var greeted = false;

    function greeting(lang) {
      return agent.greeting(lang || 'es');
    }

    function greet(lang) {
      if (greeted) return null;
      greeted = true;
      var text = greeting(lang);
      addMessage(history, 'agent', text, null);
      return text;
    }

    function send(text) {
      var clean = (text || '').trim();
      if (!clean) return null;
      addMessage(history, 'visitor', clean, null);
      var reply = agent.answer(clean, conversation);
      addMessage(history, 'agent', reply.text, reply.card);
      return reply;
    }

    return {
      history: history,
      conversation: conversation,
      agent: agent,
      greeting: greeting,
      greet: greet,
      send: send,
    };
  }

  // ── Backend attempt (Session 5 wiring point) ─────────────────
  // Tries the live backend when backendUrl is set; returns a
  // Promise that resolves to the reply object or null when the
  // backend cannot be reached (caller falls back to the rule
  // agent). Never throws for a network failure. sessionId keeps
  // the server-side conversation (discovery state) across
  // messages; when omitted the server uses 'default'.

  function tryBackendChat(backendUrl, fetchFn, text, history, sessionId) {
    if (!backendUrl || typeof fetchFn !== 'function') {
      return Promise.resolve(null);
    }
    var url = String(backendUrl).replace(/\/$/, '') + '/api/chat';
    var body = { message: text, history: history.messages.slice(-20) };
    if (sessionId) body.sessionId = sessionId;
    var timeout = new Promise(function (resolve) {
      setTimeout(function () { resolve(null); }, 2500);
    });
    var attempt = fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(function (res) {
      if (!res || !res.ok) return null;
      return res.json();
    }).then(function (data) {
      // The backend answers { text, card } (server.js also sends
      // `reply` as an alias, like Aura's server).
      var text = data && (typeof data.text === 'string' ? data.text
        : (typeof data.reply === 'string' ? data.reply : null));
      if (!data || text === null) return null;
      return { text: text, card: data.card || null, via: 'backend' };
    }).catch(function () { return null; });
    return Promise.race([attempt, timeout]);
  }

  // ── DOM widget ───────────────────────────────────────────────
  // mountChatWidget(container, session, options) builds the
  // floating button + panel inside `container` and wires events.
  // options: { backendUrl, sessionId, storageKey, typingDelayMs, lang }.
  // No-op (returns null) when there is no DOM — Node/tests.

  function mountChatWidget(container, session, options) {
    if (typeof document === 'undefined' || !container) return null;
    var opts = options || {};
    var lang = opts.lang || 'es';
    var typingDelayMs = typeof opts.typingDelayMs === 'number' ? opts.typingDelayMs : 450;
    var storageKey = opts.storageKey || 'comercial-chat-history-v1';
    var fetchFn = typeof fetch !== 'undefined' ? fetch : null;

    container.classList.add('chat-widget');
    container.innerHTML =
      '<button type="button" class="chat-widget__button" aria-label="Chat" aria-expanded="false">' +
      '<span class="chat-widget__button-label" aria-hidden="true">💬</span></button>' +
      '<section class="chat-widget__panel" hidden aria-label="Chat">' +
      '<header class="chat-widget__header"><span class="chat-widget__title" data-i18n="chat.title">Asistente comercial</span>' +
      '<span class="chat-widget__subtitle" data-i18n="chat.subtitle">IA · responde en tu idioma</span>' +
      '<button type="button" class="chat-widget__close" data-i18n-aria-label="chat.close" aria-label="Cerrar chat">×</button></header>' +
      '<div class="chat-widget__messages" role="log" aria-live="polite"></div>' +
      '<div class="chat-widget__typing" hidden>Escribiendo…</div>' +
      '<form class="chat-widget__form">' +
      '<input class="chat-widget__input" type="text" autocomplete="off" ' +
      'placeholder="Escribe tu mensaje…" data-i18n-placeholder="chat.placeholder" data-i18n-aria-label="chat.placeholder" aria-label="Escribe tu mensaje" />' +
      '<button class="chat-widget__send" type="submit" data-i18n="chat.send">Enviar</button></form>' +
      '<p class="chat-widget__demo-note" data-i18n="chat.demoNote">Demo: el agente es IA, los precios son de demo.</p>' +
      '</section>';

    var button = container.querySelector('.chat-widget__button');
    var panel = container.querySelector('.chat-widget__panel');
    var closeBtn = container.querySelector('.chat-widget__close');
    var messagesEl = container.querySelector('.chat-widget__messages');
    var typingEl = container.querySelector('.chat-widget__typing');
    var form = container.querySelector('.chat-widget__form');
    var input = container.querySelector('.chat-widget__input');

    // Static widget labels follow the page language (i18n.js,
    // Session 5) when it is loaded.
    if (typeof window !== 'undefined' && window.ComercialI18n) {
      window.ComercialI18n.applyI18n(container, lang);
    }

    function persistHistory() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(storageKey, JSON.stringify(session.history.messages));
        }
      } catch (e) { /* demo storage is best-effort */ }
    }

    function restoreHistory() {
      try {
        if (typeof localStorage === 'undefined') return;
        var raw = localStorage.getItem(storageKey);
        if (!raw) return;
        var saved = JSON.parse(raw);
        if (Array.isArray(saved)) {
          saved.forEach(function (m) {
            if (m && typeof m.text === 'string') {
              addMessage(session.history, m.role || 'visitor', m.text, m.card || null);
            }
          });
        }
      } catch (e) { /* corrupted demo storage: start fresh */ }
    }

    function renderMessage(msg) {
      var bubble = document.createElement('div');
      bubble.className = 'chat-message chat-message--' + msg.role;
      var textEl = document.createElement('div');
      textEl.className = 'chat-message__text';
      textEl.textContent = msg.text;
      bubble.appendChild(textEl);
      if (msg.card && msg.card.type === 'micro-result') {
        var cardWrap = document.createElement('div');
        cardWrap.innerHTML = renderMicroResultCardHTML(msg.card, session.conversation.lang || lang);
        bubble.appendChild(cardWrap.firstChild);
      }
      messagesEl.appendChild(bubble);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function renderAll() {
      messagesEl.innerHTML = '';
      session.history.messages.forEach(renderMessage);
    }

    function setOpen(open) {
      panel.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) {
        if (session.history.messages.length === 0) {
          var hello = session.greet(lang);
          if (hello) renderMessage(session.history.messages[0]);
        } else {
          renderAll();
        }
        input.focus();
      }
    }

    function handleSend(text) {
      var clean = (text || '').trim();
      if (!clean) return;
      // Visitor message goes in immediately; the agent reply
      // follows after the typing state (rule agent is instant,
      // the delay keeps the typing state visible and honest).
      var visitorMsg = addMessage(session.history, 'visitor', clean, null);
      renderMessage(visitorMsg);
      persistHistory();
      typingEl.hidden = false;
      var done = function (reply) {
        typingEl.hidden = true;
        if (!reply) return;
        var agentMsg = addMessage(session.history, 'agent', reply.text, reply.card || null);
        renderMessage(agentMsg);
        persistHistory();
      };
      var backend = tryBackendChat(opts.backendUrl, fetchFn, clean, session.history, opts.sessionId);
      backend.then(function (backendReply) {
        if (backendReply) {
          setTimeout(function () { done(backendReply); }, typingDelayMs);
          return;
        }
        setTimeout(function () {
          var reply = session.agent.answer(clean, session.conversation);
          done(reply);
        }, typingDelayMs);
      });
    }

    button.addEventListener('click', function () { setOpen(panel.hidden); });
    closeBtn.addEventListener('click', function () { setOpen(false); });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var value = input.value;
      input.value = '';
      handleSend(value);
    });

    restoreHistory();
    if (session.history.messages.length > 0) renderAll();

    return {
      open: function () { setOpen(true); },
      close: function () { setOpen(false); },
      send: handleSend,
      session: session,
    };
  }

  return {
    escapeHtml: escapeHtml,
    createHistory: createHistory,
    addMessage: addMessage,
    renderMicroResultCardHTML: renderMicroResultCardHTML,
    createChatSession: createChatSession,
    tryBackendChat: tryBackendChat,
    mountChatWidget: mountChatWidget,
  };
}));
