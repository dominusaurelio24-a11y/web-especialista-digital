# Product — Especialista Comercial, demo viva con IA real

## Qué es el Comercial

El Especialista Comercial es el agente digital de ventas de una pyme ficticia de Miami («Soluciones Hogar Miami», servicios para el hogar). Atiende por chat al visitante que describe su negocio o su problema, le hace el diagnóstico, le entrega un microresultado (qué pierde hoy por no atender a sus clientes), le propone el siguiente paso (auditoría, llamada o propuesta) y hace seguimiento al día siguiente. Cuando no puede resolver algo, escala a la operadora humana.

Es el **Especialista Digital #2** del catálogo de DOMINUS y la demo viva de lo que DOMINUS vende: «WhatsApp atendido y con seguimiento» para pymes hispanas. La misma plantilla (catálogo de datos + agente IA + panel de operadora) se convierte en el comercial de cualquier negocio cambiando solo el archivo de catálogo. Este proyecto lo prueba con una pyme de servicios para el hogar como negocio principal y un taller mecánico ficticio como segundo negocio de demostración.

## A quién sirve

- **Visitantes (dueños de pymes)** — quieren saber qué pierden por no atender y cuál es el siguiente paso, sin llamar por teléfono, a cualquier hora.
- **Operadora del negocio** — quiere ver las conversaciones del día, los leads clasificados (caliente / tibio / frío), los seguimientos pendientes y la cola de conversaciones que necesitan atención humana, todo en una sola pantalla.
- **Supervisor / revisor** — quiere ver un producto real, bilingüe, con IA en vivo y evidencia de que la plantilla es reutilizable (segundo negocio).

## Propuesta de valor central

> Una pyme pequeña pierde clientes cada día por no contestar a tiempo. El Comercial lo mide, lo muestra y no deja que la conversación muera: diagnostica, propone el siguiente paso y hace seguimiento.

## Tono y voz del agente

- Directo, profesional, sin rodeos. Dice lo que el negocio pierde y lo que toca hacer.
- Se presenta siempre como el asistente digital comercial del negocio — nunca finge ser humano.
- Responde en el idioma del visitante (EN/ES).
- Si no sabe algo, lo dice con honestidad y ofrece conectar con la operadora.
- El microresultado se etiqueta siempre como estimación de demo, nunca como dato real del negocio del visitante.

## Lo que el Comercial NO hace

- No procesa pagos.
- No envía SMS ni emails reales.
- No tiene acceso a WhatsApp real (el canal WhatsApp en el panel es simulado y está etiquetado como «modo demo»).
- No inventa precios, horarios ni datos de negocios reales — toda respuesta se basa en el catálogo de demo y en lo que el visitante cuenta.
- No contacta prospectos reales desde la demo (la demo es para mostrar, no para contactar).

## Uso propio — dogfooding (orden de David 3 dic 15:19)

El Comercial se diseña para que DOMINUS lo use en su propio negocio como primer caso vivo: conseguir prospectos calificados con su propio flujo (descubrimiento → diagnóstico → microresultado → seguimiento). La demo pública sigue siendo solo para mostrar, con datos simulados. A diferencia de las agencias que venden automatización sin usarla para sí mismas, DOMINUS usa sus propios especialistas — esa es la prueba de que funcionan, y es el ángulo del contenido.

## Negocio ficticio principal: Soluciones Hogar Miami

- **Nombre:** Soluciones Hogar Miami
- **Ciudad:** Miami, FL (ficticio)
- **Dirección:** 1450 NW 7th Avenue, Miami, FL 33125 (ficticia)
- **Teléfono:** (305) 555-0148 (ficticio)
- **Horario:** lunes a sábado, 8:00–18:00
- **Servicios de demo:** limpieza del hogar, mantenimiento menor, limpieza profunda (ver catálogo completo en `js/catalog.js`)
- **Ofertas comerciales de demo:** auditoría gratuita, puesta en marcha, seguimiento mensual

## Segundo negocio (prueba de plantilla): Taller Mecánico El Pistón

- **Nombre:** Taller Mecánico El Pistón
- **Ciudad:** Miami, FL (ficticio)
- **Servicios de demo:** cambio de aceite, frenos, revisión general (ver `js/catalog-taller.js`)
