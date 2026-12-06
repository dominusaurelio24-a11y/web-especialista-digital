# Tasks — Especialista Comercial (DOMINUS)

**How to use:** one build session per numbered group (Sessions 1–8, per DOM-06). Mark `- [x]` when the task passes its requirement checks. Do not skip the QA tasks at the end. This build is done directly by the agent — Kiro has no credits — but the `.kiro` spec/steering/hook/MCP pattern from Aura is kept as the DOMINUS demo standard. Work CONTINUOUSLY (David 6 dic 07:29): no pauses between sessions; if a session is cut off, resume immediately where it left off.

## Sesión 1 — Repo y base (sáb 6 dic)
- [x] 1. Prepare the public GitHub repo `comercial-especialista-digital` (owner account: `dominusaurelio24-a11y`, same as Aura) with MIT LICENSE and README skeleton — bundle ready for the Supervisor to create the repo and push from the Asus (never push from the shared VM)
  - _Requirements: 8.1, 8.2_
- [x] 2. Create the `/.kiro` structure: `requirements.md`, `design.md`, `tasks.md` in `.kiro/specs/comercial-especialista-digital/`, adapted from Aura to the commercial flow
  - _Requirements: 8.2_
- [x] 3. Create steering docs: `product.md` (what the Comercial is, who it serves), `tech.md` (static frontend + Node backend, no framework), `structure.md` (repo layout from design.md)
  - _Requirements: 8.2_
- [x] 4. Create the agent hook `.kiro/hooks/run-tests.json` (fires on save under `public/js/` or `tests/`, runs the unit tests) and the MCP registration `.kiro/settings/mcp.json` (`comercial-catalogue`)
  - _Requirements: 8.4_
- [x] 5. Scaffold `public/` directories (`css/`, `js/`, `i18n/`) and `server/` + `tests/` (placeholders with `.gitkeep`); `index.html` and the visual system come in Session 2, per DOM-06 (sesión 2 = frontend)
  - _Requirements: 1.1_

## Sesión 2 — Catálogo y flujo comercial (dom 7 dic)
- [x] 6. Implement the business catalogue in `js/catalog.js`: «Soluciones Hogar Miami» (3 demo offers EN/ES with demo price, hours, contact) — the only file that changes per business
  - _Requirements: 1.1, 2.1_
- [x] 7. Implement the discovery + diagnosis flow in `js/seguimiento.js`: discovery questions, micro-result computation (missed messages × demo conversion value), lead classification (hot / warm / cold), next-step proposal (audit / call / proposal)
  - _Requirements: 2.1, 2.2, 3.1, 3.2_
- [x] 8. Write unit tests in `tests/diagnostico.test.js`: micro-result math, classification rules, follow-up date logic
  - _Requirements: 2.2, 3.2_

## Sesión 3 — Agente (dom 7 dic)
- [x] 9. Implement intent detection in `js/agent.js`: `descubrir`, `diagnosticar`, `microresultado`, `siguiente-paso`, `seguimiento`, `clasificar`, `human`, `other` (20 sample messages EN/ES as tests)
  - _Requirements: 2.1, 2.2, 2.3_
- [x] 10. Implement the rule-based agent: catalogue lookup answers, discovery conversation flow (sector → size → how they attend today → volume), micro-result card, honest "I don't know" + human offer
  - _Requirements: 2.1, 2.2, 2.3, 3.1, 4.1_
- [x] 11. Implement language detection + reply in the visitor's language
  - _Requirements: 2.3_
- [x] 12. Write unit tests in `tests/intents.test.js` (20 messages EN/ES)
  - _Requirements: 2.1_

## Sesión 4 — Chat y panel (lun 8 dic)
- [x] 13. Build the chat widget (`chat.js`): open/close, greeting from the agent, typing state, message history, micro-result rendered as a card
  - _Requirements: 1.2_
- [x] 14. Build the operator dashboard (`dashboard.html`): today's conversations, lead list with classification, "needs human" queue on top, human reply box, follow-ups list for tomorrow
  - _Requirements: 5.1, 5.2, 5.3_
- [x] 15. Build the simulated WhatsApp thread in the dashboard, labelled "demo mode — simulated channel, no live WhatsApp API", routed through the same agent
  - _Requirements: 6.1, 6.2_
- [x] 16. Seed demo data: 3 conversations today (1 hot lead with follow-up due tomorrow, 1 warm, 1 "needs human"), 2 follow-ups pending, 1 WhatsApp thread
  - _Requirements: 5.1_

## Sesión 5 — Bilingüe y backend en vivo + MCP (sáb 6 dic — hecha, adelantada frente al plan)
- [x] 17. Implement `i18n.js` EN/ES toggle for the whole interface
  - _Requirements: 1.3_
- [ ] 18. Verify the free Gemini key works: the Supervisor recovers «Gemini API Key DOM-06» in AI Studio at deploy time and sets it in the Render env — never write its value in the repo, the board or the chat. One live call from `server.js` before building the rest of this session
  - _Status (6 dic, sesión 5): NO se puede verificar desde la VM — la clave solo la recupera el Supervisor en AI Studio al desplegar. El servidor está listo: `GET /api/health` → `gemini:true` y un `POST /api/chat` son la verificación de una llamada en vivo al desplegar. Modelo por defecto `gemini-flash-lite-latest` (igual que Aura), overridible con `GEMINI_MODEL` en env; el Supervisor confirma el modelo exacto al desplegar._
  - _Requirements: 7.1_
- [x] 19. Implement `server/server.js` (Node + Express, same pattern as Aura): `POST /api/chat`, `POST /api/diagnostico`, `POST /api/seguimiento`, `GET /api/seguimientos`, Gemini free-tier key from env, never exposed to the browser — OBLIGATORIO: the demo video and the QA use the live-AI path; the rule-based agent is only a fallback if the backend is down
  - _Requirements: 7.1, 7.3_
- [x] 20. Wire the frontend to prefer the backend when reachable and fall back to the rule-based agent silently when it is not — the fallback is resilience only; the submitted demo MUST show the live-AI path
  - _Requirements: 7.1, 7.2_
- [x] 21. Create the MCP server for the commercial catalogue: `server/mcp-comercial.js` (stdio) with read-only tools `list_offers` and `list_followups` against the same catalogue and follow-up logic; register it in `.kiro/settings/mcp.json`; verify it lists in the MCP panel
  - _Requirements: 8.4_

## Sesión 6 — Publicación, pulido y segundo negocio (mar 9 dic)
- [ ] 22. Deploy the frontend to GitHub Pages; verify the public URL works with no install
  - _Requirements: 8.3_
- [ ] 23. Deploy the backend to Render free tier (OBLIGATORIO: the public demo URL must serve the live-AI path); verify the live-AI path with the free Gemini key — health `{"status":"ok","gemini":true}`
  - _Status: `render.yaml` created in Session 1 (web service `comercial-backend`, free, rootDir `server`); the Render connection is a manual step in the dashboard by the Supervisor, no account is created from here._
  - _Requirements: 7.1_
- [x] 24. Polish pass: visual review on mobile + desktop, fix contrast and spacing
  - _Status (6 dic, sesión 6): contraste verificado por cálculo en todos los pares (blanco sobre teal 5.01, teal-dark 7.58, warm 4.68 → oscurecido a #8a5f0e, 5.64; muted sobre fondo 5.03; texto sobre fondo 13.89; #bcd3de sobre navy 9.43 — todos AA). Sin :focus-visible en ningún elemento: añadido outline 3px teal-dark (blanco sobre navy) para enlaces, botones e inputs. Móvil revisado: panel de chat min(360px, 100vw-2.5rem), nav con wrap, hero 1.5rem ≤560px — sin cambios necesarios._
  - _Requirements: 1.1_
- [x] 25. Create the second-business demo data: `public/js/catalog-taller.js` — a fictional auto-repair workshop («Taller Mecánico El Pistón», Miami) with 3 services (EN/ES, demo price) in the same shape as `catalog.js`; verify the agent diagnoses and follows up with the workshop data by swapping only the catalogue file
  - _Status (6 dic, sesión 6): catálogo creado (cambio de aceite US$49, frenos US$149, diagnóstico del motor US$99; mismo paquete de ofertas; DEMO US$65). Verificado en `tests/taller.test.js` (12/12): saludo y precios del taller en ES/EN, horario y dirección del taller sin fugas del negocio principal, diagnóstico completo 30/día → 12 perdidos × US$65 = US$780/día, hot, proposal; seed de demo vía swap en vm con el mismo flujo._
  - _Requirements: 9.1_
- [x] 26. Write the remaining unit tests to reach ≥100 in green (`tests/seguimiento.test.js` + coverage of the full flow; Aura: 136/136)
  - _Status (6 dic, sesión 6): ya había 120/120; añadidos `tests/seguimiento.test.js` (15 tests: domingo→lunes 9:00, no-mutación, progresión de descubrimiento, segundo diagnóstico, volumen fraccionario/negativo) y `tests/taller.test.js` (12 tests). Total 147/147 en verde, 9 archivos. Hook run-tests.json actualizado a la suite completa._
  - _Requirements: 2–5, 9_

## Sesión 7 — QA y vídeo (mié 10 dic)
- [ ] 27. Run the full manual QA checklist (full discovery flow, micro-result card, unclear answers, language switch, dashboard queue, WhatsApp demo thread, second-business swap) in EN and ES, on the live-AI path first, then with the backend down (fallback check)
  - _Status (6 dic, sesión 7 — QA LOCAL HECHA, vía en vivo pendiente del despliegue): suite 148/148 en verde (9 archivos); sonda QA manual `/tmp/dom06-qa-sesion7.js` 19/19 en verde contra los módulos reales: flujo completo ES y EN (microresultado US$540/día, hot, propuesta), respuesta poco clara y fuera de tema → «no sé» honesto + oferta de humano (needsHuman), cambio de idioma a mitad de flujo, pedir microresultado/seguimiento tras el diagnóstico, dashboard (needs-human primero, hot primero, seguimientos lun 7 dic 9:00), respuesta humana que limpia la cola, hilo WhatsApp demo etiquetado con respuesta del catálogo, taller (US$49, diagnóstico US$780/día hot), i18n 22 claves EN+ES, sin secretos. Servidor en vivo sin clave: health ok/gemini:false, todas las páginas y assets 200, /api/diagnostico hot US$540 + seguimiento lun 7 dic 9:00, /api/chat 503, /api/seguimiento 201, tryBackendChat → null con backend caído (cae al agente por reglas). DOS HALLAZGOS CORREGIDOS: (a) «tengo un taller mecánico» no lo entendía el parser de sector y escalaba a humano — añadidas palabras de taller/auto a agent.js + test nuevo en taller.test.js (13 tests); (b) la fecha del seguimiento se mostraba como «Mon Dec 07 2026 09:00:00 GMT+0000...» dentro de respuestas en español — añadido formatFollowupDay localizado en agent.js (3 usos) + test actualizado en intents.test.js («lunes, 7 de diciembre»). PENDIENTE: repetir la lista en la vía de IA EN VIVO (primero) y con backend caído en el despliegue real (ítems 22/23, del Supervisor)._
  - _Requirements: 1–9_
- [ ] 28. Record the demo video (screen recording, under 3 minutes): 1) the problem (a pyme loses customers by not answering), 2) visitor gets a diagnosis + micro-result by chat, 3) agent proposes the next step + follow-up, 4) operator dashboard, 5) what it is for DOMINUS (dogfooding), 6) the same agent serving the second business (workshop) by swapping only the catalogue data (30 s) — the catalogue pitch. Voiceover or captions only — no face needed
  - _Status (6 dic, sesión 7 — GUION LISTO, grabación pendiente del despliegue): guion completo en `hidden_files/DOM-06-video-guion.md` (~2 min 45 s, voz en off en español, sin cara, con los datos reales de la demo: 30 mensajes → 12 perdidos × US$45 = US$540/día, US$11.880/mes; taller US$780/día). NO se puede grabar todavía: la demo debe mostrar la vía de IA EN VIVO y eso exige Pages + Render desplegados (ítems 22/23, del Supervisor)._
  - _Requirements: 8.3, 9.1, 9.2_
- [ ] 29. Upload the video as public on YouTube
  - _Requirements: 8.3_

## Sesión 8 — Datos simulados + QA final y entrega (jue 11 dic, antes del plazo 12 dic 20:00)
- [x] 30. Consolidate the simulated data (in-memory + localStorage): verify no real payments, no real WhatsApp, no invented prices/hours/testimonials anywhere; demo labels visible («demo», «demo estimate»)
  - _Status (6 dic, sesión 8 — AUDITORÍA HECHA, limpia): sin código de pagos (solo la guardrail «never asks for payment data» en el spec y «no requiere tarjeta» en steering); WhatsApp solo simulado, etiquetado «Demo mode — simulated channel, no live WhatsApp API» / «Modo demo — canal simulado, sin WhatsApp real» en demo-data.js y en el dashboard; sin testimonios (el prompt del servidor prohíbe inventar testimonios, precios, horarios o datos reales); precios etiquetados «demo price» / «Precio de demo» y el microresultado «demo estimate» / «estimación de demo»; horarios del negocio ficticio (lun–sáb 8:00–18:00) con etiqueta demo; teléfono (305) 555-0148 en rango ficticio 555, dirección y teléfono marcados ficticios en catalog.js y en el pie del sitio; sin secretos (escaneo: 0 coincidencias); localStorage solo para historial del chat y estado del panel (demo, in-memory + localStorage). Etiquetas «demo» visibles: título del sitio y del panel, nota del hero «Demo — negocio ficticio, precios de demo, sin WhatsApp real», pie «negocio ficticio», nota del dashboard «datos ficticios de hoy; el hilo de WhatsApp es simulado». Suite final: 148/148 en verde (9 archivos)._
  - _Requirements: 2, 5, 9_
- [x] 31. Final review of the repo (license visible, `/.kiro` present and not gitignored, README with run instructions + demo URL + video link)
  - _Status (6 dic, sesión 8 — REVISIÓN HECHA, 1 corrección): LICENSE MIT visible (Copyright 2026 DOMINUS); `.kiro/` presente (specs, steering, hooks, settings) y NO ignorado en `.gitignore` (sin coincidencia «kiro»); README con instrucciones de ejecución local (frontend sin instalar + backend con GEMINI_API_KEY), estructura y despliegue. CORRECCIÓN: la sección Demo afirmaba la URL pública «disponible desde la Sesión 6» y el vídeo «publicado en la Sesión 7» — ambos falsos hoy (sin repo ni despliegue); corregidos a «pendiente de despliegue por el Supervisor» y «pendiente de grabación tras el despliegue», sin inventar URLs. Bundle final: 43 archivos (sin node_modules), ~372 KB._
  - _Requirements: 8.1, 8.2_
- [ ] 32. Final live verification by the Supervisor: public repo, Pages live, Render backend live with real Gemini answering, tests green, video on YouTube — then move this task to `tareas/hechas/` with the evidence (URLs, SHA, number of tests, screenshot of the live AI answering) and report [DOM-06] [HECHO]
  - _Requirements: 8.3_
