/**
 * dashboard.js — Operator dashboard logic for the Comercial (DOM-06, Session 4)
 *
 * Renders the seed demo data (public/js/demo-data.js) as the operator
 * view: today's conversations, lead list with classification, the
 * "needs human" queue ON TOP, the simulated WhatsApp thread (labelled
 * demo mode) and the follow-ups list for tomorrow.
 *
 * State lives in localStorage (demo, in-memory + localStorage per the
 * design): the seed is stored once, human replies and follow-up
 * completions update it. Pure helpers (leadBadgeClass,
 * formatFollowupDate, buildDashboardModel) are DOM-free and covered
 * by tests/demo-data.test.js through demo-data; DOM rendering runs
 * only when `document` exists.
 *
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();          // Node / tests
  } else {
    root.ComercialDashboard = factory(); // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  'use strict';

  var STORAGE_KEY = 'comercial-dashboard-demo-v1';

  // ── Pure helpers ─────────────────────────────────────────────

  function leadBadgeClass(classification) {
    if (classification === 'hot') return 'lead__badge--hot';
    if (classification === 'warm') return 'lead__badge--warm';
    return 'lead__badge--cold';
  }

  function formatFollowupDate(dueDate, lang) {
    var d = dueDate instanceof Date ? dueDate : new Date(dueDate);
    if (isNaN(d.getTime())) return '';
    var locale = lang === 'es' ? 'es-ES' : 'en-US';
    return d.toLocaleDateString(locale, {
      weekday: 'long', day: 'numeric', month: 'long',
    }) + ' 9:00 AM';
  }

  // Build the view model the dashboard renders: the needs-human
  // queue first, then leads sorted hot → warm → cold, then
  // follow-ups, then the WhatsApp demo thread.
  function buildDashboardModel(data) {
    var conversations = data.conversations || [];
    var order = { hot: 0, warm: 1, cold: 2 };
    var leads = conversations
      .filter(function (c) { return c.lead; })
      .map(function (c) { return c.lead; })
      .sort(function (a, b) {
        var oa = order[a.classification];
        var ob = order[b.classification];
        return (oa === undefined ? 9 : oa) - (ob === undefined ? 9 : ob);
      });
    return {
      needsHuman: conversations.filter(function (c) { return c.needsHuman; }),
      leads: leads,
      conversations: conversations,
      followups: (data.followups || []).slice().sort(function (a, b) {
        return new Date(a.dueDate) - new Date(b.dueDate);
      }),
      whatsappThreads: data.whatsappThreads || [],
    };
  }

  // ── Storage (demo) ───────────────────────────────────────────

  function loadData(seedFn) {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.conversations)) return parsed;
        }
      }
    } catch (e) { /* corrupted demo storage: re-seed */ }
    var data = seedFn();
    saveData(data);
    return data;
  }

  function saveData(data) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      }
    } catch (e) { /* demo storage is best-effort */ }
  }

  function resetData(seedFn) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY);
    } catch (e) { /* ignore */ }
    return loadData(seedFn);
  }

  // ── DOM rendering ────────────────────────────────────────────
  // renderDashboard(container, data, demoDataLib, lang) fills the
  // dashboard sections. Human replies go through
  // demo-data.addHumanReply and persist to localStorage.

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function messageLogHTML(messages) {
    if (!messages || messages.length === 0) return '<p class="empty">Sin mensajes.</p>';
    return '<ul class="message-log">' + messages.map(function (m) {
      return '<li><span class="message-log__role">' + escapeHtml(m.role) + ':</span> ' +
        escapeHtml(m.text) + '</li>';
    }).join('') + '</ul>';
  }

  function renderDashboard(container, data, demoDataLib, lang) {
    if (typeof document === 'undefined' || !container) return null;
    var model = buildDashboardModel(data);
    var l = lang || 'es';

    function replyBoxHTML(convId) {
      return '<form class="reply-box" data-conv="' + escapeHtml(convId) + '">' +
        '<input type="text" placeholder="' + (l === 'es' ? 'Responder como persona…' : 'Reply as a human…') + '" ' +
        'aria-label="' + (l === 'es' ? 'Responder como persona' : 'Reply as a human') + '" />' +
        '<button class="button" type="submit">' + (l === 'es' ? 'Enviar' : 'Send') + '</button></form>';
    }

    var queueHTML = model.needsHuman.length === 0
      ? '<p class="empty">' + (l === 'es' ? 'Nadie esperando a una persona.' : 'Nobody waiting for a human.') + '</p>'
      : model.needsHuman.map(function (c) {
          return '<article class="card"><h4>' + escapeHtml(c.visitor) +
            ' <span class="lead__badge lead__badge--hot">' +
            (l === 'es' ? 'NECESITA HUMANO' : 'NEEDS HUMAN') + '</span></h4>' +
            messageLogHTML(c.messages) + replyBoxHTML(c.id) + '</article>';
        }).join('');

    var leadsHTML = model.leads.length === 0
      ? '<p class="empty">' + (l === 'es' ? 'Sin leads hoy.' : 'No leads today.') + '</p>'
      : model.leads.map(function (lead) {
          var conv = null;
          model.conversations.forEach(function (c) { if (c.lead && c.lead.id === lead.id) conv = c; });
          return '<article class="card lead lead--' + escapeHtml(lead.classification) + '"><h4>' +
            escapeHtml(conv ? conv.visitor : lead.id) +
            ' <span class="lead__badge ' + leadBadgeClass(lead.classification) + '">' +
            escapeHtml(lead.classification) + '</span></h4>' +
            '<p>' + (l === 'es' ? 'Mensajes/día: ' : 'Messages/day: ') + lead.volumePerDay +
            ' · ' + (l === 'es' ? 'Siguiente paso: ' : 'Next step: ') + escapeHtml(lead.nextStep) +
            ' · ' + (l === 'es' ? 'Canal: ' : 'Channel: ') + escapeHtml(lead.channel) + '</p>' +
            (conv ? messageLogHTML(conv.messages) : '') + '</article>';
        }).join('');

    var followupsHTML = model.followups.length === 0
      ? '<p class="empty">' + (l === 'es' ? 'Sin seguimientos pendientes.' : 'No pending follow-ups.') + '</p>'
      : '<ul class="message-log">' + model.followups.map(function (f) {
          return '<li class="followup--' + escapeHtml(f.status) + '">' +
            '<strong>' + escapeHtml(f.leadId) + '</strong> — ' +
            formatFollowupDate(f.dueDate, l) + ' · ' + escapeHtml(f.status) +
            ' <button type="button" class="button button--secondary" data-followup-done="' +
            escapeHtml(f.id) + '">' + (l === 'es' ? 'Marcar hecho' : 'Mark done') + '</button></li>';
        }).join('') + '</ul>';

    var waHTML = model.whatsappThreads.length === 0
      ? '<p class="empty">' + (l === 'es' ? 'Sin hilos de WhatsApp.' : 'No WhatsApp threads.') + '</p>'
      : model.whatsappThreads.map(function (t) {
          return '<article class="card thread"><h4>' + escapeHtml(t.visitor) + '</h4>' +
            '<p class="thread__label">' + escapeHtml((t.demoLabel && (t.demoLabel[l] || t.demoLabel.en)) || '') + '</p>' +
            messageLogHTML(t.messages) + replyBoxHTML(t.id) + '</article>';
        }).join('');

    container.innerHTML =
      '<section class="queue" aria-labelledby="queue-title"><h3 id="queue-title">' +
      (l === 'es' ? 'Cola «necesita humano»' : '“Needs human” queue') + '</h3>' + queueHTML + '</section>' +
      '<section aria-labelledby="leads-title"><h3 id="leads-title">' +
      (l === 'es' ? 'Leads de hoy' : 'Today’s leads') + '</h3><div class="dashboard__grid">' + leadsHTML + '</div></section>' +
      '<section aria-labelledby="followups-title"><h3 id="followups-title">' +
      (l === 'es' ? 'Seguimientos pendientes' : 'Pending follow-ups') + '</h3>' + followupsHTML + '</section>' +
      '<section aria-labelledby="wa-title"><h3 id="wa-title">WhatsApp (simulado)</h3>' +
      '<div class="dashboard__grid">' + waHTML + '</div></section>';

    // Wire human replies (conversations + WhatsApp threads share
    // the same handler: a person answers, the flag clears).
    Array.prototype.forEach.call(container.querySelectorAll('.reply-box'), function (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var input = form.querySelector('input');
        var text = input.value;
        if (!text.trim()) return;
        var convId = form.getAttribute('data-conv');
        var target = null;
        data.conversations.forEach(function (c) { if (c.id === convId) target = c; });
        if (!target) {
          data.whatsappThreads.forEach(function (t) { if (t.id === convId) target = t; });
        }
        if (target) {
          demoDataLib.addHumanReply(target, text);
          saveData(data);
          renderDashboard(container, data, demoDataLib, lang);
        }
      });
    });

    // Wire follow-up completion.
    Array.prototype.forEach.call(container.querySelectorAll('[data-followup-done]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-followup-done');
        data.followups.forEach(function (f) {
          if (f.id === id && demoDataLib && demoDataLib.markFollowupDone) {
            demoDataLib.markFollowupDone(f);
          } else if (f.id === id) {
            f.status = 'done';
          }
        });
        saveData(data);
        renderDashboard(container, data, demoDataLib, lang);
      });
    });

    return model;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    leadBadgeClass: leadBadgeClass,
    formatFollowupDate: formatFollowupDate,
    buildDashboardModel: buildDashboardModel,
    loadData: loadData,
    saveData: saveData,
    resetData: resetData,
    renderDashboard: renderDashboard,
  };
}));
