/**
 * catalog-taller.js — Taller Mecánico El Pistón data (second business)
 *
 * The SECOND business for the DOM-06 template proof (Session 6,
 * task 25): the same agent serves a different business by swapping
 * ONLY the catalogue file — no code changes anywhere else.
 *
 * Swap: in `public/index.html` and `public/dashboard.html` replace
 * `<script src="js/catalog.js"></script>` with
 * `<script src="js/catalog-taller.js"></script>`; on the backend
 * point `server/server.js` at this file instead of `catalog.js`.
 * Both files expose the same global / module shape
 * (`ComercialCatalog` with BUSINESS, HOURS, SERVICES, OFFERS, DEMO
 * and the getService / getOffer / listServices / listOffers
 * lookups), so the agent, diagnosis, dashboard and demo seed work
 * unchanged — verified by `tests/taller.test.js`.
 *
 * All data here is FICTIONAL demo data for the fictional business
 * "Taller Mecánico El Pistón" (Miami). Prices are demo "from"
 * prices, the address and phone are fictional. Nothing here is
 * real-business data.
 *
 * Used by: browser (script tag) and Node backend (require).
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();          // Node / tests
  } else {
    root.ComercialCatalog = factory();   // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  // ── Business info ────────────────────────────────────────────
  // Fictional business (demo). Address and phone are fictional.
  var BUSINESS = {
    name:    'Taller Mecánico El Pistón',
    nameEs:  'Taller Mecánico El Pistón',
    address: '2200 SW 8th Street, Miami, FL 33135',
    phone:   '(305) 555-0173',
    city:    'Miami, FL',
    type:    'auto_repair',
  };

  // ── Hours ────────────────────────────────────────────────────
  // openDays: 0=Sun,1=Mon,2=Tue,3=Wed,4=Thu,5=Fri,6=Sat
  var HOURS = {
    openDays:  [1, 2, 3, 4, 5, 6],   // Mon–Sat
    closedDays:[0],                   // Sun
    openTime:  '08:00',
    closeTime: '18:00',
    // Human-readable labels
    label: {
      en: 'Monday – Saturday, 8:00 AM – 6:00 PM. Closed Sunday.',
      es: 'Lunes – Sábado, 8:00 AM – 6:00 PM. Cerrado domingo.',
    },
  };

  // ── Services ─────────────────────────────────────────────────
  // priceUSD is the demo "from" price shown on the site.
  var SERVICES = [
    {
      id:          'cambio-aceite',
      icon:        '🛢️',
      durationMin: 45,
      priceUSD:    49,
      name: {
        en: 'Oil Change',
        es: 'Cambio de Aceite',
      },
      description: {
        en: 'Oil and filter change for most cars: full-synthetic oil, filter, and a basic 10-point check.',
        es: 'Cambio de aceite y filtro para la mayoría de autos: aceite sintético, filtro y revisión básica de 10 puntos.',
      },
    },
    {
      id:          'frenos',
      icon:        '🛑',
      durationMin: 120,
      priceUSD:    149,
      name: {
        en: 'Brake Service',
        es: 'Servicio de Frenos',
      },
      description: {
        en: 'Brake pads and rotors inspection and replacement, with a road test before delivery.',
        es: 'Revisión y cambio de pastillas y discos de freno, con prueba de manejo antes de la entrega.',
      },
    },
    {
      id:          'diagnostico-motor',
      icon:        '🔍',
      durationMin: 90,
      priceUSD:    99,
      name: {
        en: 'Engine Diagnostics',
        es: 'Diagnóstico del Motor',
      },
      description: {
        en: 'Computer diagnostics for warning lights, strange noises and loss of power, with a written report.',
        es: 'Diagnóstico por computadora para luces de advertencia, ruidos extraños y pérdida de potencia, con informe escrito.',
      },
    },
  ];

  // ── Commercial offers (the DOMINUS package, demo prices) ─────
  // Same package as the main catalogue: audit, setup, monthly.
  var OFFERS = [
    {
      id:       'audit',
      priceUSD: 0,
      priceNote: {
        en: 'Free demo audit',
        es: 'Auditoría de demo gratuita',
      },
      name: {
        en: 'Free Audit',
        es: 'Auditoría Gratuita',
      },
      description: {
        en: 'We review how your business answers today and show you what you lose by not answering on time.',
        es: 'Revisamos cómo atiende tu negocio hoy y te mostramos lo que pierdes por no contestar a tiempo.',
      },
    },
    {
      id:       'setup',
      priceUSD: 249,
      priceNote: {
        en: 'One-time demo price',
        es: 'Precio de demo, pago único',
      },
      name: {
        en: 'Setup',
        es: 'Puesta en Marcha',
      },
      description: {
        en: 'We set up your digital commercial assistant with your catalogue, hours and follow-up flow.',
        es: 'Configuramos tu asistente comercial digital con tu catálogo, horarios y flujo de seguimiento.',
      },
    },
    {
      id:       'monthly',
      priceUSD: 99,
      priceNote: {
        en: 'Per month, demo price',
        es: 'Por mes, precio de demo',
      },
      name: {
        en: 'Monthly Follow-up',
        es: 'Seguimiento Mensual',
      },
      description: {
        en: 'Your assistant keeps answering and following up every month, so no conversation dies.',
        es: 'Tu asistente sigue atendiendo y haciendo seguimiento cada mes, para que ninguna conversación muera.',
      },
    },
  ];

  // ── Demo economics (for the micro-result estimate) ───────────
  // DEMO ASSUMPTION, not real data: average gross value of one
  // converted missed message for a small auto-repair workshop
  // (higher ticket than home services, so a higher demo value).
  // Used ONLY to compute the "demo estimate" micro-result, which
  // is always labelled as an estimate, never as the visitor's
  // real numbers.
  var DEMO = {
    conversionValueUSD: 65,
    workingDaysPerMonth: 22,
  };

  // ── Lookups ──────────────────────────────────────────────────
  function getService(id) {
    for (var i = 0; i < SERVICES.length; i++) {
      if (SERVICES[i].id === id) return SERVICES[i];
    }
    return null;
  }

  function getOffer(id) {
    for (var i = 0; i < OFFERS.length; i++) {
      if (OFFERS[i].id === id) return OFFERS[i];
    }
    return null;
  }

  function listServices() { return SERVICES.slice(); }
  function listOffers()   { return OFFERS.slice(); }

  return {
    BUSINESS: BUSINESS,
    HOURS: HOURS,
    SERVICES: SERVICES,
    OFFERS: OFFERS,
    DEMO: DEMO,
    getService: getService,
    getOffer: getOffer,
    listServices: listServices,
    listOffers: listOffers,
  };
}));
