# Structure — Layout del repositorio

Referencia canónica del layout de archivos. Toda sesión debe respetar esta estructura y no crear archivos fuera de ella sin actualizar este documento.

```
comercial-especialista-digital/
│
├── .kiro/
│   ├── specs/
│   │   └── comercial-especialista-digital/
│   │       ├── requirements.md        ← criterios de aceptación por requisito
│   │       ├── design.md              ← arquitectura, componentes, decisiones
│   │       └── tasks.md               ← tareas por sesión con estado [x]/[ ]
│   ├── steering/
│   │   ├── product.md                 ← qué es el Comercial, a quién sirve, tono
│   │   ├── tech.md                    ← stack, reglas que no cambian, convenciones
│   │   └── structure.md               ← este archivo
│   ├── hooks/
│   │   └── run-tests.json             ← hook: corre tests al guardar js/tests
│   └── settings/
│       └── mcp.json                   ← MCP server comercial-catalogue
│
├── public/
│   ├── index.html                     ← sitio del negocio (hero, servicios, horario, contacto)
│   ├── dashboard.html                 ← panel de la operadora
│   ├── css/
│   │   ├── main.css                   ← variables, reset, tipografía, layout
│   │   └── components.css             ← tarjetas, botones, widget de chat, dashboard
│   ├── js/
│   │   ├── catalog.js                 ← datos del negocio (el único archivo que cambia por negocio)
│   │   ├── catalog-taller.js          ← datos del taller (segundo negocio demo)
│   │   ├── seguimiento.js             ← lógica de seguimiento y clasificación (sin DOM)
│   │   ├── agent.js                   ← router de intents + agente por reglas
│   │   ├── chat.js                    ← widget de chat (DOM)
│   │   └── i18n.js                    ← toggle EN/ES + diccionario
│   └── i18n/
│       ├── en.json                    ← strings EN
│       └── es.json                    ← strings ES
│
├── server/
│   ├── server.js                      ← Express: /api/chat, /api/diagnostico, /api/seguimiento, /api/seguimientos
│   ├── mcp-comercial.js               ← MCP server stdio
│   ├── package.json
│   └── .env.example                   ← GEMINI_API_KEY=your_key_here
│
├── tests/
│   ├── diagnostico.test.js            ← microresultado, clasificación, fechas de seguimiento
│   ├── intents.test.js                ← 20 mensajes EN/ES → intent esperado
│   └── seguimiento.test.js            ← seguimiento: crear, completar, pendientes
│
├── .gitignore                         ← node_modules, .env — NUNCA .kiro
├── LICENSE                            ← MIT
└── README.md                          ← qué es, cómo correr, URL demo, cómo se usó la plantilla
```

## Reglas de estructura

- `.kiro/` **nunca** va en `.gitignore`. Es parte del estándar de demo de DOMINUS.
- `server/.env` **siempre** va en `.gitignore`. La key de Gemini no toca el repo.
- `public/js/catalog.js` es el único archivo de datos del negocio. El agente lo importa; el backend también lo usa (mismo módulo). Para el segundo negocio se usa `catalog-taller.js` en su lugar — sin tocar nada más.
- Todos los archivos JS del frontend son scripts clásicos (no ES modules), cargados con `<script src="...">` en orden en el HTML. Sin `import`/`export` en el browser.
