# Especialista Comercial — demo viva con IA real (DOMINUS)

**El Especialista Comercial** es el agente digital de ventas de «Soluciones Hogar Miami», una pyme ficticia de servicios para el hogar en Miami. Atiende por chat al visitante, le hace el diagnóstico de su negocio, le entrega un microresultado (qué pierde hoy por no atender a sus clientes), le propone el siguiente paso (auditoría, llamada o propuesta) y hace seguimiento al día siguiente.

Es el Especialista Digital #2 del catálogo **DOMINUS** y la demo viva de lo que DOMINUS vende («WhatsApp atendido y con seguimiento»): la misma plantilla (catálogo + agente + panel) se convierte en el comercial de cualquier pyme cambiando solo el archivo de datos. Está construido sobre la plantilla de **Aura** (especialista #1, atención al cliente, salón de Miami).

---

## Demo

🌐 **URL pública:** `https://dominusaurelio24-a11y.github.io/comercial-especialista-digital/` _(pendiente de despliegue por el Supervisor — Sesión 6, ítem 22; el repo aún no existe)_

📹 **Video demo:** _(pendiente de grabación tras el despliegue — Sesión 7, ítem 28)_

---

## ¿Qué hace el Comercial?

| Función | Descripción |
|---|---|
| Catálogo | 3 ofertas de demo con precio USD |
| Chat con IA | Diagnóstico por Gemini (free tier) con el catálogo como fuente de verdad |
| Microresultado | Estimación de demo de lo que el negocio pierde hoy por no atender |
| Siguiente paso | Auditoría / llamada / propuesta, a elección del visitante |
| Seguimiento | Recordatorio simulado al día siguiente, con clasificación del lead (caliente / tibio / frío) |
| Bilingüe | Responde en el idioma del visitante (EN/ES) |
| Panel operadora | Conversaciones, leads, seguimientos pendientes, cola «necesita humano» |
| WhatsApp demo | Canal simulado etiquetado «modo demo» |
| Fallback | Agente por reglas si el backend no está disponible |

---

## Cómo correrlo localmente

### Solo frontend (sin IA en vivo)

```bash
# No requiere instalación — abre directamente en el navegador
open public/index.html
```

### Con backend (IA en vivo via Gemini)

```bash
cd server
npm install
cp .env.example .env
# Agrega tu GEMINI_API_KEY de Google AI Studio en .env
node server.js
```

Luego abre `public/index.html` en el navegador. El frontend detecta el backend y usa Gemini automáticamente.

### Variables de entorno

| Variable | Descripción |
|---|---|
| `GEMINI_API_KEY` | Clave gratuita de [Google AI Studio](https://aistudio.google.com) |
| `PORT` | Puerto del servidor (default: 3000) |

---

## Estructura del proyecto

```
comercial-especialista-digital/
├── .kiro/
│   ├── specs/comercial-especialista-digital/   # requirements, design, tasks
│   ├── steering/                                # product.md, tech.md, structure.md
│   ├── hooks/                                   # run-tests.json
│   └── settings/mcp.json                       # MCP server comercial-catalogue
├── public/
│   ├── index.html                               # Sitio del negocio
│   ├── dashboard.html                           # Panel de la operadora
│   ├── css/                                     # Estilos (comercial, limpio)
│   ├── js/                                      # catalog, catalog-taller, seguimiento, agent, chat, dashboard, demo-data, i18n
│   └── i18n/                                    # Diccionarios EN/ES
├── server/
│   ├── server.js                                # Express + Gemini
│   └── mcp-comercial.js                         # MCP server (stdio)
├── tests/                                    # 148 tests en verde (9 archivos)
│   ├── diagnostico.test.js
│   ├── intents.test.js
│   ├── chat.test.js
│   ├── demo-data.test.js
│   ├── i18n.test.js
│   ├── seguimiento.test.js
│   ├── taller.test.js
│   ├── server.test.js
│   └── mcp.test.js
├── LICENSE
└── README.md
```

---

## Cómo se usó la plantilla de Aura

Este proyecto se construye en **8 sesiones** (sesiones 1–8, ver `.kiro/specs/comercial-especialista-digital/tasks.md`) realizadas directamente por el agente — Kiro no tiene créditos para este build. El patrón `.kiro` (specs, steering, hooks, MCP) es el estándar de demo de DOMINUS probado por Aura.

| Herramienta | Uso |
|---|---|
| **Specs** (`.kiro/specs/`) | `requirements.md`, `design.md` y `tasks.md` guiaron cada sesión. El agente los leyó al inicio de cada sesión y trabajó contra los criterios de aceptación. |
| **Steering** (`.kiro/steering/`) | `product.md`, `tech.md` y `structure.md` mantuvieron al agente alineado con la visión del producto, las decisiones técnicas (sin framework, sin build step) y el layout del repo en cada sesión. |
| **Hook** (`.kiro/hooks/run-tests.json`) | Se dispara al guardar cualquier archivo en `public/js/` o `tests/` y corre la suite de tests, reportando pass/fail en la sesión activa. |
| **MCP server** (`.kiro/settings/mcp.json`) | `comercial-catalogue` expone `list_offers` y `list_followups` como herramientas para verificar el catálogo sin leer el código. |

La diferencia respecto al vibe coding: el agente no solo generó código — leyó los specs, respetó las decisiones de arquitectura del steering, y cada cambio fue verificado contra los criterios de aceptación antes de marcarse como completo.

## Despliegue

- **Nunca push desde la VM compartida:** bundle → scp al Asus → verificar hooks → push desde el Asus. El despliegue lo hace el Supervisor.
- **Clave Gemini:** se recupera en AI Studio al desplegar («Gemini API Key DOM-06», cuenta dominusaurelio24) y se pone directo en el env de Render. Nunca se escribe su valor en el repo, el tablero ni el chat.
