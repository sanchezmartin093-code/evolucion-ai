# Evolucion AI

> Evolución AI (plugin para Obsidian)

> Documentación en español. English README: [README.md](README.md) · Guías en inglés: [docs/](docs/GETTING-STARTED.md) · [Privacidad](PRIVACY.md) · [Seguridad](SECURITY.md)

Pega todas las evoluciones médicas previas de un paciente (texto plano, desordenadas) y, si hace falta, adjunta fotos de laboratorios o estudios. Una IA lo consolida y devuelve **tres columnas listas para copiar**: **Diagnóstico**, **Evolución** y **Plan**, todo en MAYÚSCULAS, dentro de límites configurables por columna, con contador en vivo y botón de acortar. También guarda el resultado como nota en tu vault, junto con las fotos adjuntas.

Está diseñado **móvil primero** (Pixel 9 / cualquier teléfono de ~412 px): un **único bloque superior fijo** con las camas y la barra de pestañas (**Datos · Recorrida · Pendientes · DX · EVO · PLAN · Enviar**; se desliza horizontalmente si no entra), revisión colapsable en una línea, y una **barra de acciones al pie** (zona del pulgar) con el botón **Entrega** siempre visible, apoyada **por encima de la navbar flotante y del botón `+` de Obsidian** (se reserva su geometría real, `--navbar-height` + `--navbar-bottom-offset`). En móvil se ocultan los íconos nativos duplicados de la cabecera de Obsidian y se muestra un único **Menú ▾** consolidado, badge de fotos (`Fotos · N`) y estados vacíos guiados. El **modelo** y la **plantilla activa** se eligen en **Ajustes del plugin** (ya no hay barra rápida ni chips duplicados en el panel); el panel arranca en **Modo enfocado** y las opciones poco frecuentes se muestran al activar **Modo avanzado** desde el menú. En escritorio se mantienen las tres columnas en paralelo. Incluye **plantillas clínicas** por especialidad (la de Martín, Clínica Clásica, UTI, Cirugía, Guardia y las tuyas guardadas como notas `.md` en el vault) y **gestión de API multi-proveedor** con catálogo de modelos, ventana de contexto, visión y tokens/cuota disponibles.

> Herramienta de documentación. El resultado es un borrador: revisalo siempre antes de copiarlo a la historia clínica o enviarlo. No es un dispositivo médico ni un sistema certificado.

## Qué hace

- **Procesar texto pegado**: ordena cronológicamente el material, consolida el estado actual y redacta las tres columnas con el formato pedido.
- **Diagnóstico**: diagnósticos activos, uno por línea (`- `), de mayor a menor importancia clínica.
- **Evolución dirigida por plantilla**: por defecto usa la plantilla **Clínica Médica — Formato Martín** (NEUROLÓGICO, HEMODINÁMICO, RESPIRATORIO, INFECCIOSO, RENAL, HEMATOLÓGICO, ABDOMEN, QUIRÚRGICO, METABÓLICO) con las guías detalladas de cada sistema (vasoactivos, medicación con dosis y horario, ecocardiograma con FE/TAPSE/septum, fórmula leucocitaria y cultivos del más reciente al más antiguo, glicada, etc.). Los sistemas sin datos muestran `SIN DATOS REGISTRADOS` salvo que la plantilla active **omitir sistemas vacíos**. También están las plantillas Clínica Clásica, UTI, Cirugía General postoperatorio y Guardia SOAP. Los estudios van como sub-ítems `* ESTUDIO FECHA: HALLAZGO` y el guardián los reubica según las reglas de la plantilla activa (en Martín, leucocitos/fórmula/cultivos → INFECCIOSO; Hb/plaquetas → HEMATOLÓGICO).
- **Fecha de hoy en el prompt**: la fecha actual viaja en el mensaje a la IA para que calcule bien `DÍA N DE INTERNACIÓN / DÍA M DE ANTIBIÓTICO` aunque la última nota pegada sea de ayer.
- **Cambios del día por sistema y días clínicos**: cada sistema de la Evolución arranca directamente con lo nuevo respecto de las notas previas (si no hay cambios en ese sistema, `SIN CAMBIOS`), sin línea general de cambios. La Evolución también arranca con `- DÍA X DE INTERNACIÓN / DÍA X DE ANTIBIÓTICO` cuando las fechas lo permiten. Ambos se pueden apagar en Ajustes.
- **Plan**: un ítem por diagnóstico, en el mismo orden, con solo lo documentado.
- **Todo en MAYÚSCULAS**: el plugin lo fuerza en código sobre cada columna antes de mostrarla, copiarla o guardarla.
- **Límites por columna** (caracteres o palabras), configurables. Contador en vivo `1842 / 2500 caracteres · FALTAN 658` (o `SOBRAN 120`). Si una columna se pasa, el plugin hace una pasada extra de IA para acortarla conservando diagnósticos, fechas, valores alterados, dosis y plan; también hay botón **Acortar** manual. Los límites también se editan al vuelo desde el botón **Límites de texto** del panel.
- **Texto plano editable**: debajo de las columnas, un bloque a pantalla completa con las tres una debajo de la otra. Se puede **editar, borrar o agregar** directamente ahí: al escribir (o al salir del campo) los cambios se parsean por secciones (`DIAGNÓSTICO`, `EVOLUCIÓN`, `PLAN`) y la línea `PACIENTE:` y se sincronizan con las columnas, contadores, checklist, borrador y nota guardada. Botones: **Copiar todo** (escritorio), **Compartir** (hoja nativa del teléfono), **WhatsApp** (logo original; el texto sale con guiones `–` en vez de `-`/`*` para que WhatsApp no lo muestre como viñetas) y **Correo**. Se quitó el botón **Expandir** porque el texto plano ahora crece en el lugar; **WhatsApp** y **Correo** siguen en la barra de acciones del texto plano y en la Entrega (no en la barra inferior). El campo **Paciente / cama / servicio** está arriba del cuadro de entrada y se antepone al texto y a la nota guardada.
- **Recorrida y Pendientes (dos apartados nuevos)**: **Recorrida** guarda por cama las decisiones de la recorrida médica (nuevos medicamentos, interconsulta con fulano, estudios solicitados, etc.) en un cuadro de texto libre. **Pendientes** es una lista de tags por cama donde agregás cada pendiente y lo marcás con un cuadradito **hecho / no hecho** (o lo quitás con ×); muestra el conteo de hechos. Ambos se guardan automáticamente por cama en los borradores locales (IndexedDB). Cada panel tiene un botón **Incluir en EVO ✓ / Oculto en EVO**: cuando está incluido, el texto de Recorrida y solo los pendientes marcados **hechos** se envían a la IA como fuente válida al **Procesar / Procesar pendientes**, de modo que el modelo **se vuelve a correr y actualiza Diagnóstico, Evolución y PLAN en conjunto**; el texto completo, la nota guardada y **Exportar todo** reflejan esa nueva corrida. Editar la Recorrida, marcar/desmarcar o agregar/quitar un pendiente **nunca llama a la IA automáticamente**: la cama queda **pendiente** y aparece un aviso local **“Evolución desactualizada por cambios en recorrida o pendientes. No se envió nada a la IA.”** con un botón explícito **Actualizar con IA**. No se envía nada (sin costo de tokens) hasta que tocás ese botón o **Procesar / Procesar pendientes**. **Los pendientes hechos también aparecen en la columna Planes de la Entrega** bajo `- PENDIENTES REALIZADOS` (el botón de Pendientes también los oculta ahí; se sincroniza al recargar o generar la entrega). En escritorio se ven debajo de las columnas.
- **Caja de evoluciones previas**: en **Datos** hay un recuadro compacto bajo **EVOLUCIONES PREVIAS** con botones **Pegar**, **Copiar** y **Cargar ejemplo**; el textarea tiene scroll propio y no crece sin límite. Solo ese campo va en recuadro: las columnas y el texto plano siguen siendo texto embebido sin cajas ni scroll interno.
- **Modo revisión inline**: resalta dentro de DX, EVO y PLAN cada dato sin respaldo en el texto (fármacos, fechas, números, diagnósticos) y pide confirmación antes de copiar/compartir si hay datos sin respaldo.
- **Historial y deshacer por cama**: guarda versiones de las columnas con diff (marcando lo generado por IA), permite restaurar/deshacer y se conserva en el backup JSON.
- **Primeros pasos**: guía de 3 pasos (proveedor/conexión → ejemplo → primera nota), se muestra sola la primera vez y recuerda el progreso.
- **Costo estimado**: chip con costo aproximado antes de procesar (precios configurables por modelo, 0 en Ollama local) y aviso si se supera el presupuesto diario; también en la Entrega.
- **Atajos y comodidad**: `Ctrl/Cmd+Enter` procesa, `Alt+N` nuevo día, `Alt+E` entrega, `Alt+R` revisión, `Alt+Z` deshacer; indicador **Guardando… / Guardado ✓** y doble clic/toque para renombrar cama.
- **Revisión colapsable antes de enviar** (sin IA): un chip de una línea (`N OBSERVACIÓN(ES) ▾` o `SIN OBSERVACIONES`) que se despliega al tocarlo; avisos por sistemas faltantes de la plantilla o "SIN DATOS REGISTRADOS", diagnósticos sin ítem en el plan (reconoce siglas, p. ej. `NAC`), estudios con "FECHA NO LEGIBLE" y "PENDIENTE".
- **Ampliar fotos**: un clic en la miniatura abre la imagen ampliada; otro clic acerca o aleja.
- **Fotos de estudios con visión**: adjuntá fotos de laboratorio, ecografía, TAC, etc. (desde la galería o el archivo). La IA extrae valores, unidades y rangos del propio informe, y consigna hallazgos como `LEUCOCITOSIS: LEUCOCITOS 12.400/MM³` en el sistema que corresponda.
- **Fechas de estudios**: siempre la fecha de realización del estudio. La IA la lee de la imagen; si no se puede leer escribe `FECHA NO LEGIBLE` y no inventa. Podés fijarla a mano con el campo "Fecha del estudio" de cada imagen.
- **Guardianes deterministas (sin IA)** — `src/guardians.ts`, funciones puras que corren después del modelo (misma entrada → misma salida):
  - **Días clínicos**: `DÍA N DE INTERNACIÓN / DÍA M DE ANTIBIÓTICO` se calcula en código con la fecha de ingreso o de inicio de antibiótico documentada en el texto y la fecha de hoy. Si no hay fecha documentada, la línea se borra: no se inventa. El modelo ya no escribe esa línea (si la escribe, se descarta).
  - **Estudios en su sistema**: cada sub-ítem `*` se reubica por palabras clave (hemograma/coagulación → HEMATOLÓGICO, ionograma → RENAL, hepatograma → ABDOMEN, hemodinamia/troponina/ECG/ecocardiograma → HEMODINÁMICO, TAC de tórax → RESPIRATORIO, etc.), se separan los `*` escritos en la misma línea que el sistema y se ordenan los sistemas.
  - **Fármacos**: corrige la grafía contra el texto (p. ej. `ENTOXAPARINA` → `ENOXAPARINA` si el texto dice enoxaparina).
  - **Respaldo en el texto (sin fotos)**: verifica que cada número, fecha, fármaco y diagnóstico de la salida figure en el texto pegado (tolerando separadores `12.400`/`12,400`, decimales `0,2`/`0.2`, siglas y palabras equivalentes). Si algo no está, pide **una corrección al modelo** con la lista exacta; si igual queda, elimina determinísticamente los diagnósticos y sus ítems del plan y los estudios `*` sin respaldo, y avisa del resto en la checklist. Los números o fármacos que sigan sin respaldo se marcan en la checklist y piden confirmación antes de copiar o compartir. Con fotos, los valores leídos de la imagen no se pueden verificar contra el texto: el guardián igual recalcula días, reubica estudios y corrige fármacos.
- **Temperatura 0 por defecto** y prompt con **VERACIDAD ESTRICTA (DATOS SOLO DEL TEXTO)**: no deducir diagnósticos desde el tratamiento, no completar nombres de enfermedades que no estén escritos y copiar números, fechas y fármacos tal como figuran.
- **Camas (pestañas)**: una pestaña por cama con el formato `C1: PÉREZ, JUAN`, `C2: GÓMEZ, ANA`, … (si la cama no tiene paciente, solo `C1`). Cada chip muestra un **punto de estado**: gris (vacía), ámbar (borrador pendiente o modificado sin reprocesar), verde (procesada) o rojo (excede el límite). Cada cama tiene su propio borrador (texto pegado, paciente, columnas y fotos). Se agregan con **+ Cama** y las acciones de la cama activa viven en el menú **⋯**: Renombrar, Mover a la izquierda / derecha, **Nuevo día**, **Limpiar cama** y **Borrar cama** (ambas con confirmación). Pensado para las 6–10 camas de una terapia.
- **Menú único consolidado (Menú ▾) y Modo enfocado**: reemplaza a los antiguos menús Cama ▾ y Ronda ▾. En **Modo enfocado** (por defecto) muestra lo de todos los días: **Procesar pendientes**, **Nuevo día**, **Renombrar cama**, **Ajustes del plugin (modelo y plantilla)** y **Modo avanzado** (más **Configurar API key** si falta); en escritorio oculta **Procesar todas**, **Exportar todo** y **Límites de texto** de la barra. Al activar **Modo avanzado** aparecen **Plantilla de esta cama…**, mover izquierda/derecha, **Procesar todas de nuevo**, **Exportar todo**, **Límites de texto**, **Limpiar cama** y **Borrar cama**. La preferencia se recuerda en el dispositivo.
- **Interfaz bilingüe**: la interfaz se elige en **Ajustes → Evolución AI → Idioma / Language** (Automático según Obsidian, Español o English). El contenido clínico generado sigue la plantilla y el texto original (las plantillas incluidas generan texto clínico en español). El mockup admite `?lang=en` y un ítem en el menú para cambiar de idioma.
- **Plantillas clínicas**: cada cama puede usar la plantilla global o una propia (en **Menú ▾** → **Modo avanzado** → **Plantilla de esta cama…**). Las plantillas propias son notas `.md` en `Evoluciones/Plantillas/` (carpeta propia en la raíz del vault, sincronizada con Sync), editables desde Ajustes → **Plantillas por especialidad** (sistemas con su guía, instrucciones, omitir vacíos, mayúsculas): **Guardar como plantilla nueva en el vault**, guardar cambios o eliminar. Los guardianes (completeness y enrutamiento de estudios) usan la plantilla activa.
- **API multi-proveedor y modelos**: cada proveedor (Google Gemini, OpenAI, OpenRouter, Ollama, personalizado) guarda su propia API key. En Ajustes → **Proveedor y modelo**: **Actualizar modelos** consulta la API real (`/v1beta/models` con límites de contexto y salida; `/api/v1/models` de OpenRouter con visión y precio por millón; `/models`/`/api/tags` en OpenAI-compatibles y Ollama) y el selector **Modelo** vive únicamente en Ajustes (junto con **Plantilla activa** en Plantillas por especialidad).
- **Tokens disponibles y cuota**: Ajustes muestra contexto, salida máxima y visión del modelo activo; **OpenRouter** consulta saldo y crédito con **Consultar saldo**; los proveedores que envían cabeceras `x-ratelimit-*` alimentan solos el contador de tokens/requests restantes; para **Gemini** (que no expone cuota en vivo) se muestra el **consumo local del día** (solicitudes, tokens de entrada/salida) contra tu **presupuesto diario** configurable. El panel muestra una estimación de tokens de entrada antes de procesar (`≈ N tokens (estimado) · % del contexto`).
- **Procesar pendientes / todas, con Detener**: procesa en cola solo las camas cuyo texto, paciente o fotos cambiaron desde la última vez (o todas si elegís "de nuevo"), con barra de progreso, estado (`Procesando C2: GÓMEZ, ANA (2/3)…`), botón **Detener** (corta al terminar la cama actual) y resumen de procesadas / errores. Si no hay pendientes, avisa.
- **Nuevo día**: pasa las tres columnas consolidadas de la cama al cuadro de entrada como base fechada (`--- EVOLUCIÓN PREVIA (DD/MM/AAAA) ---`), limpia columnas y fotos, y deja el cursor al final para pegar o dictar solo las novedades de hoy.
- **Enviar con acciones diferenciadas**: **Compartir** abre la hoja nativa del sistema; **WhatsApp** abre `wa.me` directo con guiones `–`; **Correo** abre `mailto:` con asunto y cuerpo listos. Si el texto supera ~2.000 caracteres (límite de URL de WhatsApp), en vez de truncarlo en silencio se intenta la hoja nativa y, si no está, se copia al portapapeles con un aviso claro.
- **Copiado ✓ persistente**: al copiar una columna, su botón queda en `Copiado ✓` hasta que edites o reproceses esa columna, para saber de un vistazo qué ya pegaste en el sistema del hospital.
- **Backup y restauración** (Ajustes → Backup de camas): **Exportar JSON** vuelca antes los cambios pendientes del panel y guarda todas las camas con borradores, columnas y fotos en `Evoluciones/Exportadas/Backup camas <fecha>.json`; **Importar JSON** pide confirmación ("¿Reemplazar camas?") y reemplaza las camas actuales con las del archivo.
- **Entrega de guardia** (vista aparte; el botón **Entrega** queda siempre visible al pie del panel y también en la cinta, comando **Abrir entrega de guardia** o botón en la barra de escritorio): **hoja continua** con **una fila por cama** y **5 columnas** (Cama · Datos de afiliación · Diagnósticos · Tratamiento · Planes). La tabla es una **`<table>` real con `<colgroup>` compartido** entre cabecera y cuerpo: los títulos y el contenido quedan alineados al píxel, también al agrandar columnas (arrastrando el tirador del encabezado; doble toque restablece; en horizontal el arrastre usa el eje correcto). **Volver** regresa a Evolución AI. En móvil vertical las columnas mantienen un **ancho legible (~116 px)** con scroll horizontal suave y **Cama fija a la izquierda**; **Ampliar** abre la hoja a pantalla completa real (el contenedor deja de atrapar el layout) y **Girar** la muestra horizontal con las 5 columnas completas. En móvil la barra queda en **una sola fila**: filtro **Buscar cama, paciente o cualquier celda editada**, **Generar**, **Word** y **⋯** (menú con **Regenerar todas**, Copiar, WhatsApp, Nota y tamaño de letra 7–24 px); en escritorio todo queda a la vista. **Datos de afiliación** (nombre y apellido con edad, CI, FI con DI = hoy − FI, VVP/VVC/SVD/SNG con fecha y días desde la instalación; la cama va solo en la primera columna, editable ahí mismo), **Diagnósticos**, **Tratamiento** y **Planes**, todo **editable** celda por celda (se guarda por cama en IndexedDB). **Planes es conciso**: solo acciones concretas próximas (estudios a solicitar, interconsultas, controles, disposición), sin repetir diagnósticos, antibióticos, dosis ni tratamientos. Un guard determinístico (`ensureConciseHandoffPlanes`) conserva una respuesta breve de la IA (máx. 4 viñetas, sin líneas largas ni diagnósticos repetidos) y, si no, cae a la extracción de solo acciones desde la columna PLAN; los pendientes hechos van al final como bloque corto `- PENDIENTES REALIZADOS`. Con **Generar** (IA: solo filas faltantes o desactualizadas) se extraen las cuatro celdas desde el texto pegado + columnas de cada cama, con reglas de no inventar y `SIN DATOS` para lo ausente; **Regenerar todas** en el menú de la entrega fuerza una nueva generación aunque las camas estén al día. Cada cama tiene un pequeño botón **Ir →** que abre ese paciente directamente en Evolución AI. **Actualizar** (↻) relee las camas; **Copiar**, **WhatsApp** (guiones `–`, con aviso/fallback si supera ~2.000 caracteres), **Nota** (`Evoluciones/YY-MM-DD Entrega de guardia.md`) y **Word** (`.docx` estándar Office Open XML, A4 horizontal, márgenes 8 mm, autoajustado a una hoja; abre en Word, LibreOffice, Google Docs, Pages o WPS; en móvil ofrece compartir el archivo con la hoja del sistema; en el mockup abre una vista previa con **Descargar .docx**, **Abrir en pestaña** y **Copiar HTML** para entornos que bloquean descargas automáticas) completan las acciones.
- **Guardar en el vault**: nota `Evoluciones/YY-MM-DD <cama o paciente>.md` (p. ej. `26-12-30 PÉREZ, JUAN` o `26-12-30 C1`; si no hay ninguno, `26-12-30 Evolución`) con las tres columnas, el texto original, la plantilla usada y las fotos en `Evoluciones/adjuntos/`. Si después acortás o editás las columnas, la nota se **actualiza sola** (se reescribe el `.md` con los cambios). Las carpetas anidadas se crean por tramos.
- **Borrador persistente**: cada cama guarda su texto, paciente, fotos y columnas en el dispositivo (IndexedDB) mientras trabajás; si Obsidian se reinicia o Android cierra la app al ir a la galería, el panel restaura la cama activa (y las demás al cambiar de pestaña). **Limpiar cama** (en el menú ⋯, con confirmación) borra el borrador de la cama activa.
- **Onboarding**: si falta la API key (o la URL/modelo), aparece arriba un banner con **Configurar API key** que abre Ajustes → Evolución AI directamente.
- **Robustez**: la llamada a la IA tiene timeout (120 s) con aviso claro; si la respuesta llega mal formada se pide una vez más el JSON corregido antes de mostrar error; el acortado automático hace una sola pasada (lo que siga sobrando queda para el botón **Acortar**). Las fotos se decodifican con `createImageBitmap`/object URL (sin copia base64 completa en RAM) y se recomprimen con `toBlob`, mostrando `Preparando foto 2/4…`.
- **Copiar por columna** con un clic, siempre forzando MAYÚSCULAS aunque hayas editado a mano; el texto plano y el export también fuerzan mayúsculas.

## Instalación

### Desde el directorio de la comunidad (cuando esté publicado)

Ajustes → Complementos de la comunidad → Explorar → buscar **Evolución AI** → Instalar → Activar.

### Manual

1. Descargá `main.js`, `manifest.json` y `styles.css` de la última release.
2. Copialos en `<tu-vault>/.obsidian/plugins/evolucion-ai/`.
3. Recargá Obsidian y activá el plugin en Ajustes → Complementos de la comunidad.

### Instalar en el teléfono sin Sync (BRAT)

Si no querés depender de Obsidian Sync para el plugin: instalá **BRAT** desde Complementos comunitarios y agregá el repo `sanchezmartin093-code/evolucion-ai` como *beta plugin*.

### Desarrollo

```bash
npm install
npm run dev     # build en watch
npm test        # tests de la lógica pura (parseo, contadores, prompts)
npm run build   # typecheck + build de producción (main.js)
npm run e2e     # Playwright E2E del mockup y del styles.css real: escritorio (1440×900) y móvil (Pixel 9 / 360×732)
```

## Configuración

### Proveedor de IA

Funciona con cualquier API **compatible con OpenAI** (`/chat/completions`). En Ajustes hay un selector rápido **Proveedor** que completa la URL base y el modelo (podés editarlos después):

| Proveedor | URL base | Modelo (ejemplo) |
| --- | --- | --- |
| **Google Gemini (por defecto)** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| OpenRouter | `https://openrouter.ai/api/v1` | `google/gemini-2.5-flash` |
| Ollama local | `http://localhost:11434/v1` | `medgemma2:e4b` |
| Personalizado | la que quieras | el que quieras |

Para Gemini: creá una API key en Google AI Studio, pegala en Ajustes → Evolución AI → **API key de Google Gemini** y usá **Probar conexión**. La clave se guarda en **SecretStorage** de Obsidian (desde Obsidian 1.11.4), fuera de `data.json` y de Obsidian Sync. El modelo debe tener **visión** para leer las fotos.

- **Claves por proveedor**: al cambiar el selector de proveedor se guarda y restaura la API key de cada uno (`providerKeys`), sin volver a pegar claves.
- **Modelos**: **Actualizar modelos** trae la lista real del proveedor con su ventana de contexto, salida máxima y visión (`gemini-2.5-flash`: 1.048.576 / 65.536; OpenRouter además muestra precio por millón). Podés elegir del selector o escribir un id a mano.
- **Tokens y cuota**: consumo local del día, restante estimado contra tu **presupuesto diario**, últimas cabeceras `x-ratelimit-*` recibidas y, en OpenRouter, saldo real con **Consultar saldo**. Gemini no expone cuota restante por API: se controla con el contador local + presupuesto.

#### Modelos locales (Ollama) — opcional

El plugin sigue usando **Gemini** por defecto; si querés privacidad total o trabajar sin internet, podés elegir el proveedor **Ollama local** sin tocar la configuración de Gemini (cada proveedor guarda su clave en SecretStorage, y su URL y modelo en `data.json`). Los endpoints remotos deben usar `https://`; solo localhost, Ollama local o tu red (LAN) pueden usar `http://`:

1. Instalá [Ollama](https://ollama.com) y bajá un modelo médico abierto: `ollama pull medgemma2:e4b` (~7 GB, corre con 8–12 GB de RAM) o `ollama pull medgemma2:26b` (~18 GB, necesita 24 GB+ de RAM; en una Mac de 32 GB va bien). MedGemma 2 lee fotos, tiene 128K de contexto y corre bajo licencia HAI-DEF (pesos abiertos, no open source).
2. En Ajustes → **Proveedor**: **Ollama local**, URL `http://localhost:11434/v1` (o solo `http://localhost:11434`: el plugin agrega `/v1`), sin API key. **Actualizar modelos** consulta `/api/tags` y `/api/show` para mostrar contexto y visión de cada modelo.
3. Subí el contexto de Ollama: por defecto usa 4K y puede cortar notas largas. En la app de Ollama → Settings → **Context length** (16K o más) o arrancá con `OLLAMA_CONTEXT_LENGTH=16384 ollama serve`.
4. Desde el **Pixel** en la misma Wi-Fi: `OLLAMA_HOST=0.0.0.0 ollama serve` en la Mac y en el teléfono poné `http://IP-DE-TU-MAC:11434/v1`. El modelo corre en la Mac; el teléfono solo muestra el resultado.
5. Los modelos locales tienen hasta **10 minutos** de espera por respuesta (los de la nube, 2 minutos). En Ajustes → **Tokens disponibles y consumo** se muestra la ventana de contexto y que no hay cuota ni costo.

MedGemma y Marmoka están calibrados sobre todo en inglés/QA médica: probalos con tus evoluciones antes de confiar en el formato. Para uso diario y fotos, Gemini 2.5 Flash sigue siendo más rápido y fiel al formato.

### Plantillas clínicas

Ajustes → **Plantillas por especialidad**:

- **Plantilla activa**: la que usan las camas sin plantilla propia.
- **Editar o duplicar**: sistemas (uno por línea con `SISTEMA: guía`), instrucciones, **Omitir sistemas sin datos** y **MAYÚSCULAS**.
- **Carpeta de plantillas en el vault**: por defecto `Evoluciones/Plantillas`. Cada plantilla propia es una nota `.md` editable con frontmatter (`name`, `specialty`, `omitEmpty`, `uppercase`) y secciones `# Sistemas`, `## Instrucciones` y opcionalmente `## Reglas de estudios` (`SISTEMA: regex`). Se sincroniza con Obsidian Sync y se puede editar como cualquier nota.

### Columnas y límites

Por cada columna podés editar:

- **Título** (se muestra en el panel y en la nota).
- **Instrucción** para la IA.
- **Límite** numérico y unidad (**caracteres** o **palabras**). `0` = sin límite.

Valores iniciales (editables): Diagnóstico 500 caracteres, Evolución 2500, Plan 1000. No hace falta adivinar el límite exacto del sistema del hospital: ajustalo probando.

### Opciones

- **Acortar automáticamente**: si una columna excede su límite, se hace una segunda pasada de IA para comprimirla sin perder lo crítico.
- **Empezar cada sistema con lo nuevo**: en la Evolución, cada sistema empieza con los cambios del día (si los hay) o con `SIN CAMBIOS`.
- **Días clínicos**: los calcula el guardián determinista con las fechas del texto y la fecha de hoy (`DÍA X DE INTERNACIÓN / DÍA X DE ANTIBIÓTICO`); si no hay fecha documentada, no aparece. Se puede apagar (también borra la línea).
- **Guardar nota en el vault**: activado por defecto; las fotos se guardan en `adjuntos/` y se embeben en la nota.
- **Carpeta de notas**: por defecto `Evoluciones`.
- **Instrucciones adicionales**: se agregan al final del prompt del sistema.

## Uso

### En el teléfono (flujo pensado para una mano)

1. Abrí el panel (ícono de estetoscopio o comando **Abrir Evolución AI**). El bloque superior fijo muestra las camas (`C1: PÉREZ, JUAN`…), **+ Cama**, el **Menú ▾** consolidado y las pestañas **Datos · Recorrida · Pendientes · DX · EVO · PLAN · Enviar**. No hay íconos nativos duplicados en la cabecera.
2. En **Datos** (carga de datos): elegí la cama, escribí el paciente (opcional; actualiza el nombre del chip), y pegá las evoluciones con el menú nativo manteniendo presionado en el cuadro (se quitó el botón + Pegar). **Fotos · N** abre la galería y muestra cuántas hay adjuntas; debajo queda la estimación de tokens. El **modelo** y la **plantilla** se configuran en **Ajustes del plugin**.
3. Tocá **Procesar** en la barra al pie. Al terminar, el panel **salta solo a EVO**.
4. Navegá con las pestañas **Datos · Recorrida · Pendientes · DX · EVO · PLAN · Enviar** (cada una con punto de estado: verde OK, ámbar cerca del límite, rojo excedido). Sin contenido en una pestaña de resultado aparece un **estado vacío guiado** con **Procesar ahora** / **Ir a Datos**. En las columnas, la barra al pie ofrece **Acortar** (solo si excede), **Copiar**, **Compartir** (hoja nativa) y **Entrega** siempre visible.
5. **Copiar** deja la columna en `Copiado ✓` hasta que la edites o reproceses (el botón duplicado de la cabecera de columna se oculta en móvil). **Enviar** muestra la revisión colapsable y el texto plano editable (sin botón Expandir: se extiende en el lugar). **WhatsApp** abre `wa.me`, **Correo** abre `mailto:` y **Compartir** la hoja del sistema (en la barra superior del texto plano).
6. Para varios pacientes: en **Menú ▾** → **Procesar pendientes** procesa en cola las camas modificadas; **Detener** corta entre camas y el estado/progreso se ve en cualquier pestaña. Renombrá con **Renombrar cama** o pasá a **Modo avanzado** en el mismo menú para **Plantilla de esta cama…**, mover, **Exportar todo**, **Límites de texto**, **Procesar todas de nuevo**, limpiar o borrar.
7. Al día siguiente: en el menú **⋯** de la cama → **Nuevo día**: la evolución de ayer queda como base en **Entrada**, se limpian columnas y fotos, y solo agregás las novedades.

### En escritorio

La barra de herramientas mantiene los accesos directos (**Procesar**, **Adjuntar fotos · N**, **Acortar**, **Entrega de guardia**) y, solo en **Modo avanzado**, **Procesar todas**, **Exportar todo** y **Límites de texto**; las tres columnas se ven en paralelo (cada una con su botón Copiar) y el **Menú ▾** consolidado queda en la cabecera del panel. **WhatsApp** abre `wa.me`, **Correo** abre `mailto:` y **Compartir** la hoja nativa del sistema. **Modelo** y **Plantilla activa** se configuran en **Ajustes del plugin**.

## Móvil (Android / iOS)

Diseñado para usarse con una mano en un Pixel 9 (en Playwright, 360×732 CSS px; también verificado a ~412 px), con container queries (el layout reacciona al ancho del panel, no solo al de la pantalla) y todas las reglas móviles al final de la hoja de estilos:

- **Modo enfocado por defecto**: un único **Menú ▾** reemplaza Cama ▾ y Ronda ▾; las acciones poco frecuentes (plantilla por cama, mover, exportar todo, límites, limpiar/borrar, procesar todas de nuevo) se muestran tras activar **Modo avanzado** en el menú. **Modelo** y **Plantilla activa** están en Ajustes del plugin, sin chips ni barra rápida duplicada en el panel.
- **Bloque superior y barra inferior que se colapsan al scrollear hacia abajo** (vuelven al subir o al llegar arriba) para leer a pantalla completa; en la Entrega de guardia también se colapsan cabecera y barra de acciones al scrollear la tabla, con un botón flotante **▾** para restaurarlas. El colapso es robusto: **se pausa mientras escribís en un campo** (teclado abierto), exige contenido realmente desplazable y usa histéresis + un pequeño enfriamiento para no parpadear cerca del umbral. En **Datos** la entrada es un **recuadro compacto** (**EVOLUCIONES PREVIAS**) con botones **Pegar**, **Copiar** y **Cargar ejemplo** y scroll propio; las columnas y el texto plano siguen siendo **texto embebido sin recuadros ni scroll interno** y crecen con el contenido. En móvil los apartados **Recorrida** y **Pendientes** son pestañas propias; en escritorio se ven debajo de las columnas.
- **Accesibilidad**: foco de teclado siempre visible (`:focus-visible`), estado/errores anunciados (`role="status"`, `aria-live="polite"`), progreso expuesto como barra con `aria-valuenow`, y `prefers-reduced-motion` desactiva las transiciones de deslizamiento; el contraste de texto en tema oscuro y claro se verifica contra WCAG AA en los fixtures E2E.
- **Bloque superior fijo único**: camas + pestañas `Datos · Recorrida · Pendientes · DX · EVO · PLAN · Enviar` (44 px de alto, táctil; la tira se desliza horizontalmente si no cabe), sin dos `sticky` peleando: antes la barra de acciones y la navegación compartían `top: 0` y se tapaban entre sí. El título de la vista en Entrega de guardia se oculta en móvil (ya está la cabecera de Obsidian).
- **Barra de acciones al pie, sobre la navbar de Obsidian**: en móvil la barra (**Fotos · N** · Procesar · Entrega; columnas → Acortar · Copiar · Compartir · Entrega) es `sticky bottom` y reserva la geometría real de la navbar flotante y el botón `+` (`--navbar-height` + `--navbar-bottom-offset` + `safe-area`), tanto para la barra como para el `padding-bottom` del panel y de la Entrega; el botón **Entrega** queda siempre visible. Los íconos nativos duplicados de la cabecera de Obsidian se ocultan con `.evolucion-native-action`.
- **Táctil y legibilidad**: objetivos táctiles de **44 px** en camas, menús, pestañas, barra al pie, botones/input de Entrega, filtro y **Ir →** (40 px en pantalla completa girada); celdas de cama de 76 px con nombre; texto de columnas/texto plano y filtro de Entrega a 16 px (evita zoom automático en iOS); en Entrega vertical las columnas tienen ~116 px con scroll horizontal y **Cama fija**, encabezados 11 px y celdas mínimo 12 px. El tamaño de letra de la Entrega inicia en **12 px** (7–24 px, se guarda en Ajustes). El menú se desplaza si no cabe en pantalla.
- **Contexto y estados**: chips tocables de **modelo** y **plantilla** en Datos, badge **Fotos · N**, aviso **Todavía no procesaste esta cama** con **Procesar ahora / Ir a Datos**, y estado/progreso/errores fuera del área de entrada para que se vean en cualquier pestaña. Las acciones de **Enviar** ya no se pisan: WhatsApp directo, Correo directo y Compartir nativo.
- **E2E Playwright**: `npm run e2e` cubre el mockup (`e2e/plugin.spec.ts`, escritorio 1440×900 y móvil **Pixel 9 360×732**) **y el `styles.css` real** con fixtures propios (`e2e/real-styles.spec.ts` + `real-styles-fixture.html` / `real-styles-handoff-fixture.html`, en oscuro y claro): sticky único, barra sobre la navbar simulada, alturas táctiles, sin scroll horizontal, estado/progreso visible, `is-result-empty`, Entrega compacta y Ampliar/Girar con `container-type: normal`. Dos pruebas nuevas de UX Pixel 9 auditan todas las vistas principales y la Entrega de guardia (vertical y girada): controles táctiles de 44 px (40 girada), pausa del colapso al enfocar un campo, foco visible y `prefers-reduced-motion`, sin superposiciones entre interactivos, cabecera en dos filas, Cama y cabecera sticky, scroll horizontal hasta Planes, menú ⋯ dentro de pantalla y sin errores JS. Vitest sigue aparte con `tests/**/*.test.ts` (incluye `tests/interaction.test.ts` para el controlador de colapso).
- **Encabezado de la tabla separado del encabezado de la barra**: la fila `<thead>` usa `evolucion-handoff-headrow` (antes reutilizaba `evolucion-handoff-head`, que es `display:flex` y aplastaba los `<th>`).
- **Entrega de guardia en móvil**: en pantallas angostas la cabecera se parte en dos filas limpias (fecha + estado arriba; **← Volver**, **↻** y **Ampliar** abajo) y la barra de acciones queda en una sola fila con **Buscar…**, **Generar**, **Word** y **⋯** (Regenerar todas, Copiar, WhatsApp, Nota y tamaño de letra). **← Volver** regresa a Evolución AI y **↻** se ve en móvil. Al scrollear la tabla el colapso se pausa mientras una celda tiene foco (para escribir), y se reanuda al salir. **Ampliar** + **Girar** usan el viewport real (el `container-type` se desactiva durante pantalla completa, los controles pasan a 40 px y el arrastre de columnas sigue el eje girado). Cada fila tiene **Ir →** (44 px) para abrir ese paciente en Evolución AI; no hay botón de regeneración por fila (sí **Regenerar todas** en ⋯). La reserva de navbar de Obsidian se define fuera del `@container` (un elemento no puede consultar su propio container) y el root crece con el contenido para que el sticky superior siga fijo en todo el scroll.
- Los borradores (texto pegado, columnas y fotos pendientes de cada cama) quedan en IndexedDB del dispositivo; **Limpiar** borra el de la cama activa y **Borrar** elimina la cama con sus fotos. Nunca se envían a ningún lado.

## Estructura

```
src/
  main.ts       Plugin: ciclo de vida, comandos, vista, guardado/sincronización de la nota
  view.ts       Panel nativo (ItemView): etapas Cargar/Resultado, pestañas, barra fija, menús, acciones
  pipeline.ts   Flujo IA → parseo → mayúsculas → acortado (testeable, con chat inyectado)
  core.ts       Lógica pura: límites, parseo de JSON, checklist, estados de cama, proveedores
  guardians.ts  Guardianes deterministas: días clínicos, ubicación de estudios, fármacos, respaldo en el texto
  prompt.ts     Prompts de sistema/usuario para procesar y acortar
  ai.ts         Cliente OpenAI-compatible (requestUrl) con timeout
  draft.ts      Borradores por cama en IndexedDB (texto, fotos, columnas, backup)
  images.ts     Lectura y recompresión de fotos (JPEG, createImageBitmap + toBlob)
  notes.ts      Guardado, actualización y adjuntos de notas en el vault
  templates.ts  Plantillas clínicas incluidas, parseo/serialización y reglas de estudios
  templateStore.ts  Lectura/escritura de plantillas como notas .md en el vault
  handoff.ts    Entrega de guardia: extracción/parseo, afiliación con días, texto y markdown
  docx.ts       ZIP mínimo (STORE + CRC32) para empaquetar .docx sin dependencias
  handoffView.ts  Vista "Entrega de guardia" (tabla editable, generar con IA, copiar/compartir/guardar)
  settings.ts   Ajustes del plugin (proveedor, modelos, tokens, plantillas, columnas, backup)
  uiUtils.ts    Utilidades compartidas: portapapeles, share nativo, SVG WhatsApp, límite de texto de WhatsApp
styles.css      Estilos del panel (base primero, reglas móviles al final)
mockup/         Mockup interactivo para validar la UI sin Obsidian (panel.html + app.js)
e2e/plugin.spec.ts         E2E Playwright del mockup (escritorio + móvil): procesar, camas, texto plano
                           editable, límites, acortar, compartir, cola/detener, estados vacíos, sticky
                           y barra al pie sin solapamientos, Entrega de guardia (tabla alineada, pantalla
                           completa/Girar, menú ⋯, filtro por celdas, regenerar, columnas redimensionables,
                           copiar/Nota .md/Word .docx estándar (ZIP OOXML)/WhatsApp largo y corto), sin errores JS
e2e/real-styles.spec.ts    E2E sobre el styles.css real con fixtures (mobile/desktop, dark/light): colisiones,
e2e/real-styles-*.html     alturas táctiles, navbar reservada, Entrega compacta y container liberado
playwright.config.ts       Proyectos desktop (1440×900) y mobile (Pixel 9, 360×732) + webServers (mockup 8123, raíz 8124)
Vitest solo corre `tests/**/*.test.ts` (excluye `e2e/` para no mezclar con Playwright)
tests/ai.test.ts
tests/core.test.ts
tests/guardians.test.ts
tests/handoff.test.ts
tests/notes.test.ts
tests/pipeline.test.ts
tests/templates.test.ts
```

## Publicar en el directorio de Obsidian

1. Creá el repo en GitHub (que tenga `manifest.json` en la rama por defecto; el `id` no puede contener "obsidian" ni terminar en "plugin").
2. Creá un release con tag `1.25.3` (debe coincidir con `version` del manifest) y adjuntá `main.js`, `manifest.json`, `styles.css`. El workflow `.github/workflows/release.yml` valida el tag contra `manifest.json` y arma el release borrador al pushear el tag.
3. Entrá a [community.obsidian.md](https://community.obsidian.md/), conectá GitHub, elegí el repo y completá el formulario de envío. La revisión automática corre en cada versión.

## Privacidad, datos y seguridad

- **Modo de privacidad en Ajustes**: botones **Usar nube** (Gemini) y **Usar Ollama local**; el modelo y la plantilla activa se eligen aparte. La primera vez que se envían datos clínicos a un host remoto (procesar, generar Entrega o acortar), un modal de consentimiento nombra ese host y pide confirmación; se recuerda por host (`remoteConsentHost`). Los endpoints locales/LAN nunca preguntan.

- **Sin telemetría, anuncios ni cuentas propias.**
- Al tocar **Procesar**, **Generar**, **Probar conexión** o **Actualizar modelos**, el texto clínico y las fotos se envían al proveedor que configures: Google Gemini (`generativelanguage.googleapis.com`), OpenAI (`api.openai.com`), OpenRouter (`openrouter.ai`), Ollama local/LAN o un endpoint personalizado. Revisá los términos y retención de datos de ese proveedor.
- Las **API keys** se guardan en **SecretStorage** de Obsidian (v1.11.4+), fuera de `data.json` y de Sync. Las claves antiguas de `data.json` se migran automáticamente y se borran de ese archivo.
- Las **notas** quedan en tu vault (`Evoluciones/`), los **borradores y fotos pendientes** en IndexedDB del dispositivo, las **preferencias** en `data.json` y los **backups** en `Evoluciones/Exportadas/`.
- El portapapeles se lee con el comando **Procesar texto del portapapeles** y se escribe al copiar/compartir. **WhatsApp** y **Correo** abren `wa.me`/`mailto:`.
- El resultado es un **borrador**: revisalo siempre. No es un dispositivo médico ni un sistema certificado; no asumas cumplimiento HIPAA/GDPR. Para datos identificables usá Ollama local o contá con autorización institucional.
- Detalle completo en [PRIVACY.md](PRIVACY.md) y [SECURITY.md](SECURITY.md).

## Licencia

MIT.
