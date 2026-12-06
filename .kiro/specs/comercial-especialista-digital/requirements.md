# Requirements — Especialista Comercial, demo viva con IA real (DOMINUS)

**Producto:** el Especialista Comercial es la demo viva del paquete que DOMINUS vende («WhatsApp atendido y con seguimiento»): un agente digital que atiende por chat al visitante de una pyme, hace el diagnóstico de su negocio, le entrega un microresultado (qué pierde hoy por no atender) y hace seguimiento hasta el siguiente paso. Es el especialista digital nº 2 del catálogo DOMINUS, construido sobre la plantilla de Aura (especialista nº 1, atención al cliente, salón de Miami): la misma plantilla (catálogo + agente + panel) sirve a cualquier pyme cambiando solo los datos del catálogo; la demo lo prueba con un segundo negocio.
**Negocio ficticio principal:** «Soluciones Hogar Miami» — pyme ficticia de servicios para el hogar (limpieza y mantenimiento) en Miami. **Segundo negocio (prueba de plantilla):** «Taller Mecánico El Pistón» — taller ficticio en Miami (uno de los ejemplos de DOM-06; el otro ejemplo era clínica dental, ya usado por Aura como segundo negocio).
**Idioma:** interfaz bilingüe (EN/ES, con interruptor). El agente responde en el idioma del visitante.
**Alcance:** una vertical comercial construida completa como demo: un solo negocio ficticio, datos simulados. El catálogo es puro dato: el mismo agente atiende un segundo negocio cambiando solo el archivo del catálogo. Sin API real de WhatsApp (canal simulado con etiqueta «demo»), sin pagos, sin envío real de SMS/email, sin contactar prospectos reales desde la demo (la demo es para mostrar, no para contactar).
**Dogfooding (orden de David 3 dic 15:19):** el Comercial se diseña para que DOMINUS lo use en su propio negocio como primer caso vivo (conseguir prospectos calificados con su propio flujo). La demo pública sigue siendo solo para mostrar, con datos simulados. Aclaración de David 4 dic 05:27: esto se dice en la oferta/demo/especificación, no se reconstruye Aura.

## Requisitos

### Requirement 1 — Web de la pyme con chat
**User Story:** As a visitor, I want to see the business's services, prices and hours and open a chat, so that I can describe my business problem without calling.

#### Acceptance Criteria
1. WHEN the visitor opens the site THEN the system SHALL show services with name, description and demo price, plus hours, address and phone.
2. WHEN the visitor clicks the chat button THEN the system SHALL open the chat widget with a greeting from the commercial agent in the visitor's language.
3. WHEN the visitor switches language (EN/ES) THEN the system SHALL translate the whole interface immediately.

### Requirement 2 — El agente hace el diagnóstico y entrega un microresultado
**User Story:** As a visitor, I want to describe my business and get a diagnosis with a concrete micro-result, so that I see what I lose today by not answering my customers.

#### Acceptance Criteria
1. WHEN the visitor describes their business/problem THEN the system SHALL ask the discovery questions (sector, size, how they attend today, volume of messages/calls) and produce a diagnosis from the catalogue data (never invent prices, hours or real-business data).
2. WHEN the diagnosis is ready THEN the system SHALL show a micro-result: an estimate of what the business loses today by not attending (missed messages × demo conversion value), computed from the visitor's own answers and the demo catalogue — labelled as a demo estimate.
3. WHEN the visitor asks in Spanish THEN the system SHALL answer in Spanish; WHEN in English THEN in English.
4. WHEN the visitor asks something outside the catalogue THEN the system SHALL say so honestly and offer to pass the question to a human.

### Requirement 3 — El agente propone el siguiente paso y hace seguimiento
**User Story:** As a visitor, I want a clear next step and a follow-up, so that the conversation does not die in the chat.

#### Acceptance Criteria
1. WHEN the micro-result is delivered THEN the system SHALL propose the next step (audit / call / proposal) and record the visitor's choice.
2. WHEN a next step is agreed THEN the system SHALL schedule a follow-up (reminder for the next day, simulated) and show it in the operator dashboard.
3. WHEN the operator opens the follow-ups THEN the system SHALL show pending follow-ups with the lead's classification (hot / warm / cold) and the agreed next step.
4. WHEN a follow-up is completed THEN the system SHALL mark it done and keep the history in the conversation.

### Requirement 4 — Escalado a humano
**User Story:** As the business owner, I want the agent to pass to me the conversations it cannot solve, so that no visitor is left without an answer.

#### Acceptance Criteria
1. WHEN the agent cannot answer with confidence OR the visitor asks for a human THEN the system SHALL mark the conversation "needs human" and tell the visitor a human will reply.
2. WHEN a conversation is marked "needs human" THEN the system SHALL show it at the top of the operator dashboard queue.

### Requirement 5 — Panel del operador
**User Story:** As the operator, I want one screen with conversations, leads and follow-ups, so that I can run the day without switching tools.

#### Acceptance Criteria
1. WHEN the operator opens the dashboard THEN the system SHALL show today's conversations, the lead list with classification, pending follow-ups and the "needs human" queue.
2. WHEN the operator clicks a conversation THEN the system SHALL show the full history and allow replying as a human.
3. WHEN a follow-up is due tomorrow THEN the system SHALL show a reminder to send (simulated: marked as "reminder ready", no real SMS/email is sent).

### Requirement 6 — Canal WhatsApp (modo demo)
**User Story:** As a reviewer, I want to see that the product covers the WhatsApp channel, so that I understand the full DOMINUS service.

#### Acceptance Criteria
1. WHEN the operator opens the dashboard THEN the system SHALL show a WhatsApp-style thread labelled "demo mode — simulated channel, no live WhatsApp API".
2. WHEN a message arrives in the simulated thread THEN the system SHALL route it through the same commercial agent as the web chat.

### Requirement 7 — Modo IA en vivo obligatorio (con respaldo por reglas)
**User Story:** As a reviewer, I want to see the live AI answering, so that I know the agent is real and not a script.

#### Acceptance Criteria
1. WHEN the demo runs THEN the system SHALL answer through the live Gemini model (free key from Google AI Studio, recovered by the Supervisor at deploy time), with the catalogue as ground truth.
2. WHEN the backend is down THEN the system SHALL fall back to the rule-based agent (Requirements 2–3) so the demo never breaks — the fallback is resilience only, and the submitted video and QA MUST show the live-AI path.
3. WHEN the app runs THEN the system SHALL never expose an API key in the browser or in the public repository.

### Requirement 8 — Repo y entrega
**User Story:** As the owner, I want the repository to meet the demo standard, so that the Supervisor can verify it live and deploy it.

#### Acceptance Criteria
1. WHEN the repository is inspected THEN the system SHALL have a public GitHub repo `comercial-especialista-digital` with an MIT license file, all source code and a README with run instructions.
2. WHEN the repository is inspected THEN the system SHALL contain a `/.kiro` directory at the root with specs, steering docs and hooks (never gitignored).
3. WHEN the delivery is made THEN the system SHALL have a working public URL (GitHub Pages), a public backend URL (Render) with live AI, a demo video under 3 minutes on public YouTube, and the evidence (SHA, number of tests, screenshot of the live AI answering).
4. WHEN the repository is inspected THEN it SHALL contain at least one agent hook (`.kiro/hooks/run-tests.json`, runs tests on save) and one MCP server (`.kiro/settings/mcp.json`, catalogue tools), both documented in the README.

### Requirement 9 — La plantilla se reutiliza y la evidencia es real
**User Story:** As a reviewer, I want to see that this is a reusable product for real small businesses, not a one-off demo, so that I believe its impact.

#### Acceptance Criteria
1. WHEN the catalogue data file is swapped for a second business (fictional auto-repair shop, 3 services) THEN the system SHALL diagnose and follow up with the new data without code changes.
2. WHEN the demo video plays THEN it SHALL show the same agent serving the second business (workshop) in a short segment.
3. WHEN the demo is described THEN it SHALL say it is designed for DOMINUS to use in its own business first (dogfooding) and SHALL never include an invented testimonial, price or real-business data point.
