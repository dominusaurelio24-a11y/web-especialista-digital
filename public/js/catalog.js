/**
 * catalog.js — Soluciones Hogar Miami data
 *
 * This is the ONLY file that changes when the template is used
 * for a different business. The agent, diagnosis logic and dashboard
 * never import business-specific data from anywhere else.
 * (Second business: public/js/catalog-taller.js — same shape.)
 *
 * All data here is FICTIONAL demo data for the fictional business
 * "Soluciones Hogar Miami" (see .kiro/steering/product.md). Prices
 * are demo prices ("from" price shown on the site), the address and
 * phone are fictional. Nothing here is real-business data.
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
    name:    'Soluciones Hogar Miami',
    nameEs:  'Soluciones Hogar Miami',
    address: '1450 NW 7th Avenue, Miami, FL 33125',
    phone:   '(305) 555-0148',
    city:    'Miami, FL',
    type:    'home_services',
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
      id:          'limpieza-hogar',
      icon:        '🧹',
      durationMin: 120,
      priceUSD:    89,
      name: {
        en: 'Home Cleaning',
        es: 'Limpieza del Hogar',
      },
      description: {
        en: 'Regular cleaning for homes and apartments: kitchen, bathrooms, floors and dusting.',
        es: 'Limpieza regular para casas y apartamentos: cocina, baños, pisos y polvo.',
      },
    },
    {
      id:          'mantenimiento-menor',
      icon:        '🔧',
      durationMin: 90,
      priceUSD:    120,
      name: {
        en: 'Minor Maintenance',
        es: 'Mantenimiento Menor',
      },
      description: {
        en: 'Small home repairs: faucets, outlets, door adjustments and minor fixes.',
        es: 'Pequeñas reparaciones del hogar: grifos, enchufes, ajustes de puertas y arreglos menores.',
      },
    },
    {
      id:          'limpieza-profunda',
      icon:        '✨',
      durationMin: 240,
      priceUSD:    189,
      name: {
        en: 'Deep Cleaning',
        es: 'Limpieza Profunda',
      },
      description: {
        en: 'Thorough top-to-bottom cleaning: inside appliances, windows, grout and hard-to-reach areas.',
        es: 'Limpieza a fondo de arriba a abajo: interior de electrodomésticos, ventanas, juntas y zonas difíciles.',
      },
    },
  ];

  // ── Commercial offers (the DOMINUS package, demo prices) ─────
  // audit: free demo audit. setup: one-time setup. monthly: monthly follow-up.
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
  // converted missed message for a small home-services business.
  // Used ONLY to compute the "demo estimate" micro-result, which
  // is always labelled as an estimate, never as the visitor's
  // real numbers.
  var DEMO = {
    conversionValueUSD: 45,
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
