# Design — Especialista Comercial, demo viva con IA real (DOMINUS)

## Overview
The Comercial is a small full-stack demo with two parts: a static business website with a chat widget and an operator dashboard (frontend), and a tiny backend that gives the agent a live model (Gemini free tier). The live-AI path is the submitted demo: reviewers see the real model answering. The rule-based agent remains as a fallback if the backend is down, so the demo never breaks — but the video and the QA show the live path. It adapts the Aura template (specialist #1): same stack, same repo layout, same deployment path — only the catalogue, the agent intents and the commercial flow change.

## Architecture

```
Visitor ──▶ Static site (GitHub Pages) ──▶ Chat widget ──▶ Agent router
                                                    │            ├─▶ Rule-based agent (no key needed)
                                                    │            └─▶ Gemini API (free key, via backend)
Operator ──▶ Dashboard (same site, /dashboard) ──▶ Inbox + leads + follow-ups
Backend (Node.js, Render free tier — live AI, required for the demo) ──▶ /api/chat, /api/diagnostico, /api/seguimiento, /api/seguimientos
Agent tooling: `.kiro/hooks/run-tests.json` (tests on save) + MCP server `comercial-catalogue` (`.kiro/settings/mcp.json`, stdio, catalogue tools)
Data: in-memory + localStorage (demo). No database, no accounts, no payments.
```

## Components

### 1. Frontend (static, HTML/CSS/JS, no framework)
- `index.html` — business site: hero, services (3 demo offers: audit, setup, monthly follow-up), demo prices in USD, hours, address (fictional, Miami), phone.
- `chat.js` — chat widget: opens, sends messages, shows typing state, language detection (first message language sets the reply language), renders the micro-result as a card.
- `i18n.js` — EN/ES dictionary + toggle. EN is the default; ES is one click away.
- `dashboard.html` — operator view: today's conversations, lead list with classification (hot / warm / cold), "needs human" queue on top, simulated WhatsApp thread (labelled demo), follow-ups list with reminders.
- `seguimiento.js` — follow-up logic: next-day reminder date, status (`pending` | `done`), lead classification rules from the diagnosis.
- Style: clean, commercial, trustworthy — distinct from Aura's plum + amber (this is a different product face). Must look finished, not like a prototype.

### 2. Agent router (`agent.js`, shared by frontend and backend)
- Input: user message + conversation history + business catalogue (services, demo prices, hours, policies, commercial offers).
- Step 1: detect intent — `descubrir` (describe business/problem), `diagnosticar`, `microresultado`, `siguiente-paso` (audit / call / proposal), `seguimiento`, `clasificar`, `human`, `other`.
- Step 2: run the 11-step commercial flow as a conversation state machine: descubrimiento → investigación → diagnóstico → priorización → selección de oferta → microresultado → contacto → clasificación → seguimiento → aprendizaje → optimización. The chat only shows the steps the visitor reaches; the state machine tracks progress per conversation.
- Step 3: if a live model is available, call it with a system prompt that contains ONLY the catalogue as ground truth and the rule "never invent prices, hours, availability or real-business data; if unsure, escalate".
- Step 4: if no model is available, use the rule-based agent: keyword + catalogue lookup, discovery questions, micro-result computation from the visitor's answers, nearest next-step proposal, honest "I don't know" + human offer.
- Step 5: every answer that diagnoses, classifies or schedules writes to the lead store and/or the inbox state.
- Guardrails: the agent never claims to be human; it introduces itself as the business's digital commercial assistant; it never asks for payment data; it never contacts real prospects (demo only).

### 3. Backend (required for the demo, Node.js + Express, ~150 lines, same pattern as Aura)
- `POST /api/chat` — receives message + history, returns agent reply (Gemini free tier via Google AI Studio key from `process.env.GEMINI_API_KEY`).
- `POST /api/diagnostico` — receives the discovery answers, returns the diagnosis + micro-result.
- `POST /api/seguimiento` — creates a follow-up (validated against the follow-up logic).
- `GET /api/seguimientos` — returns pending follow-ups.
- If the backend is down, the frontend silently uses the rule-based agent so the demo never breaks. The video, the QA checklist and the reviewer's first run MUST use the live-AI path.

### 4. Data (demo, in-memory + localStorage)
- `services`: id, name EN/ES, description, priceUSD (demo), durationMin.
- `offers`: audit, setup, monthly follow-up — the 3 demo offers of the commercial package.
- `leads`: id, name, business, sector, size, messagesPerDay, classification (`hot` | `warm` | `cold`), nextStep (`audit` | `call` | `proposal`), channel (`web` | `whatsapp-demo`), createdBy (`agent` | `human`).
- `followups`: id, leadId, dueDate (next day), status (`pending` | `done`), note.
- Seed data: 3 conversations today (1 hot lead with follow-up due tomorrow, 1 warm, 1 "needs human"), 2 follow-ups pending, 1 simulated WhatsApp thread.

### 5. Agent tooling (hooks + MCP) — what the Supervisor inspects in `.kiro/`
- `.kiro/hooks/run-tests.json` — hook, fires on file save under `public/js/` or `tests/`, runs the unit tests and reports pass/fail in the session. Created in Session 1 (adapted from Aura).
- `.kiro/settings/mcp.json` — registers the MCP server `comercial-catalogue` (stdio, `server/mcp-comercial.js`): read-only tools `list_offers` and `list_followups`, against the same catalogue and follow-up logic as the backend. Created in Session 5.
- The README names all four: specs, steering, the hook and the MCP server.
- Note: Kiro has no credits for this build — the agent builds directly, no Kiro IDE. The `.kiro` spec/steering/hook/MCP pattern is kept because it is the DOMINUS demo standard proven by Aura.

## Key decisions (for the README write-up)
1. **No framework, no build step.** The site must run from GitHub Pages with zero install so reviewers test it instantly.
2. **Rule-based fallback is resilience, not the demo.** The live model is the submitted experience; the fallback only guarantees the demo never breaks if the backend is down.
3. **One vertical built completely; the catalogue is pure data.** The same agent serves a second business (auto-repair workshop) by swapping only the catalogue file — the video proves the template, without building a second app.
4. **Bilingual from day one.** EN default, ES toggle because the real market is Hispanic Miami — and it shows the product understands its customer.
5. **Honest demo labels.** The WhatsApp thread says "demo mode", the micro-result says "demo estimate", and the agent says it is AI. No fake integrations, no invented real-business data.
6. **Dogfooding by design.** The flow is the same one DOMINUS uses for its own prospecting (discovery → diagnosis → micro-result → follow-up); the demo shows it, the production use applies it.
7. **Show the Aura depth.** Specs + steering are the baseline; the hook and the MCP server are what the Supervisor inspects to score how thoroughly the template was followed.

## Testing strategy
- Unit tests (Node, no framework): intent detection on 20 sample messages EN/ES, micro-result computation, follow-up date/status logic, lead classification rules.
- Manual QA checklist (in `tasks.md`): full discovery flow, micro-result card, taken/unclear answers, language switch, dashboard queue, WhatsApp demo thread, second-business swap.
- Definition of done: every acceptance criterion in `requirements.md` passes on the public URL, in both languages, on the live-AI path first; the rule-based fallback is tested as resilience (backend down). The second-business swap (workshop catalogue) is verified before the video is recorded.

## Repo layout (created in Session 1)
```
comercial-especialista-digital/
├── .kiro/
│   ├── specs/comercial-especialista-digital/ (requirements.md, design.md, tasks.md)
│   ├── steering/ (product.md, tech.md, structure.md)
│   ├── hooks/ (run-tests.json)
│   └── settings/mcp.json
├── public/ (index.html, dashboard.html, css/, js/, i18n/)
├── public/js/catalog-taller.js (second-business demo data)
├── server/ (server.js, mcp-comercial.js, package.json)
├── tests/ (diagnostico.test.js, intents.test.js, seguimiento.test.js)
├── LICENSE (MIT)
└── README.md (what it is, how to run, demo URL, how the template was used)
```
