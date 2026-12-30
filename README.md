# Evolución AI (plugin para Obsidian)

Pega todas las evoluciones médicas previas de un paciente (texto plano, desordenadas) y, si hace falta, adjunta fotos de laboratorios o estudios. Una IA lo consolida y devuelve **tres columnas listas para copiar**: **Diagnóstico**, **Evolución** y **Plan**, todo en MAYÚSCULAS, dentro de límites configurables por columna, con contador en vivo y botón de acortar. También guarda el resultado como nota en tu vault, junto con las fotos adjuntas.

Está diseñado **móvil primero** (Pixel 9 / cualquier teléfono de ~412 px): una **barra única de 5 pestañas** (**Datos · DX · EVO · PLAN · Enviar**), revisión colapsable en una línea, barra de acciones que queda **por encima de la barra flotante de Obsidian** (sin superposiciones) y menús nativos en la cabecera para no llenar la pantalla de botones. En escritorio se mantienen las tres columnas en paralelo, con selector rápido de **modelo** y **plantilla**. Incluye **plantillas clínicas** por especialidad (la de Martín, Clínica Clásica, UTI, Cirugía, Guardia y las tuyas guardadas como notas `.md` en el vault) y **gestión de API multi-proveedor** con catálogo de modelos, ventana de contexto, visión y tokens/cuota disponibles.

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
- **Texto plano editable**: debajo de las columnas, un bloque a pantalla completa con las tres una debajo de la otra. Se puede **editar, borrar o agregar** directamente ahí: al escribir (o al salir del campo) los cambios se parsean por secciones (`DIAGNÓSTICO`, `EVOLUCIÓN`, `PLAN`) y la línea `PACIENTE:` y se sincronizan con las columnas, contadores, checklist, borrador y nota guardada. Botones: **Copiar todo** (escritorio), **Expandir** (vista completa), **Compartir** (hoja nativa del teléfono), **WhatsApp** (logo original; el texto sale con guiones `–` en vez de `-`/`*` para que WhatsApp no lo muestre como viñetas) y **Correo**. El campo **Paciente / cama / servicio** está arriba del cuadro de entrada y se antepone al texto y a la nota guardada.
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
- **Menú de ronda** (acción `⋯` de la cabecera nativa): **Plantilla clínica…**, **Modelo de IA…**, **Procesar pendientes**, **Procesar todas de nuevo**, **Exportar todo**, **Límites de texto**, **Nuevo día** y **Ajustes del plugin** (más **Configurar API key** si falta).
- **Plantillas clínicas**: cada cama puede usar la plantilla global o una propia (menú **⋯** de la cama → **Plantilla de esta cama…**). Las plantillas propias son notas `.md` en `Evoluciones/Plantillas/` (carpeta propia en la raíz del vault, sincronizada con Sync), editables desde Ajustes → **Plantillas por especialidad** (sistemas con su guía, instrucciones, omitir vacíos, mayúsculas): **Guardar como plantilla nueva en el vault**, guardar cambios o eliminar. Los guardianes (completeness y enrutamiento de estudios) usan la plantilla activa.
- **API multi-proveedor y modelos**: cada proveedor (Google Gemini, OpenAI, OpenRouter, Ollama, personalizado) guarda su propia API key. En Ajustes → **Proveedor y modelo**: **Actualizar modelos** consulta la API real (`/v1beta/models` con límites de contexto y salida; `/api/v1/models` de OpenRouter con visión y precio por millón; `/models`/`/api/tags` en OpenAI-compatibles y Ollama) y el selector rápido **Modelo** del panel permite cambiar de modelo en un toque.
- **Tokens disponibles y cuota**: Ajustes muestra contexto, salida máxima y visión del modelo activo; **OpenRouter** consulta saldo y crédito con **Consultar saldo**; los proveedores que envían cabeceras `x-ratelimit-*` alimentan solos el contador de tokens/requests restantes; para **Gemini** (que no expone cuota en vivo) se muestra el **consumo local del día** (solicitudes, tokens de entrada/salida) contra tu **presupuesto diario** configurable. El panel muestra una estimación de tokens de entrada antes de procesar (`≈ N tokens (estimado) · % del contexto`).
- **Procesar pendientes / todas, con Detener**: procesa en cola solo las camas cuyo texto, paciente o fotos cambiaron desde la última vez (o todas si elegís "de nuevo"), con barra de progreso, estado (`Procesando C2: GÓMEZ, ANA (2/3)…`), botón **Detener** (corta al terminar la cama actual) y resumen de procesadas / errores. Si no hay pendientes, avisa.
- **Nuevo día**: pasa las tres columnas consolidadas de la cama al cuadro de entrada como base fechada (`--- EVOLUCIÓN PREVIA (DD/MM/AAAA) ---`), limpia columnas y fotos, y deja el cursor al final para pegar o dictar solo las novedades de hoy.
- **+ Pegar**: lee el portapapeles y **anexa** el texto al final del cuadro de entrada (sin tener que mantener presionado en Android). Si el sistema bloquea la lectura, avisa y deja el foco en el cuadro.
- **Compartir nativo**: en móvil, **Compartir** (en el texto plano, en la barra inferior y en Exportar todo) abre la hoja del sistema con el texto completo (sin límites de URL ni cortes de `mailto:`/`wa.me`). En escritorio quedan **WhatsApp** y **Correo** como fallback (`wa.me` / `mailto:`), que abren la app con el mensaje listo pero no envían solos.
- **Copiado ✓ persistente**: al copiar una columna, su botón queda en `Copiado ✓` hasta que edites o reproceses esa columna, para saber de un vistazo qué ya pegaste en el sistema del hospital.
- **Backup y restauración** (Ajustes → Backup de camas): **Exportar JSON** vuelca antes los cambios pendientes del panel y guarda todas las camas con borradores, columnas y fotos en `Evoluciones/Exportadas/Backup camas <fecha>.json`; **Importar JSON** pide confirmación ("¿Reemplazar camas?") y reemplaza las camas actuales con las del archivo.
- **Entrega de guardia** (vista aparte; en móvil hay un botón fijo **Entrega** en la barra inferior; también ícono `clipboard-list` en la cinta, comando **Abrir entrega de guardia**, menú de ronda o botón en la barra rápida de escritorio): **hoja continua** con **una fila por cama** y **5 columnas** (Cama · Datos de afiliación · Diagnósticos · Tratamiento · Planes) visibles a la vez en el teléfono y en escritorio (sin scroll horizontal, el texto se ajusta y solo hay scroll vertical si un dato es muy largo; filtro **Buscar cama o paciente** y botón **Ampliar** que lleva la hoja a pantalla completa en horizontal, con **Girar** de respaldo; selector de tamaño de letra en números (7–24 px), exportación a **Word** (A4 horizontal, márgenes 8 mm, una hoja) y columnas redimensionables arrastrando el borde): **Datos de afiliación** (nombre y apellido con edad, CI, FI con DI = hoy − FI, VVP/VVC/SVD/SNG con fecha y días desde la instalación; la cama va solo en la primera columna, editable ahí mismo), **Diagnósticos**, **Tratamiento** (ATB con días, vasoactivos, oxígeno, furosemida, etc.) y **Planes**. Con **Generar** (IA: solo filas faltantes o desactualizadas) se extraen las cuatro celdas desde el texto pegado + columnas de cada cama, con reglas de no inventar y `SIN DATOS` para lo ausente. Todo es **editable** celda por celda (se guarda por cama en IndexedDB); las filas sin generar o desactualizadas se marcan con un chip (`A GENERAR` / `DESACTUALIZADA`). **Actualizar** relee las camas; **Copiar**, **WhatsApp** (con guiones `–`), **Nota** (`Evoluciones/YY-MM-DD Entrega de guardia.md`) y **Aa** (tamaño de letra: normal / grande / máxima) completan la barra; **Actualizar** está en la cabecera junto a **Ampliar**.
- **Exportar todo**: reúne todas las camas con evolución procesada, una debajo de la otra (`=== C1 ===`, paciente, diagnóstico, evolución, plan), con **Copiar todo**, **WhatsApp** (icono original, texto con guiones `–`, abre `wa.me`) y **Compartir** (móvil). Ya no hace falta «Guardar .md»: cada cama guarda y actualiza sola su nota en `Evoluciones/`.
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

Para Gemini: creá una API key en Google AI Studio, pegala en Ajustes → Evolución AI → **API key de Google Gemini** y usá **Probar conexión**. La clave se guarda solo en `data.json` de este plugin, en tu dispositivo. El modelo debe tener **visión** para leer las fotos.

- **Claves por proveedor**: al cambiar el selector de proveedor se guarda y restaura la API key de cada uno (`providerKeys`), sin volver a pegar claves.
- **Modelos**: **Actualizar modelos** trae la lista real del proveedor con su ventana de contexto, salida máxima y visión (`gemini-2.5-flash`: 1.048.576 / 65.536; OpenRouter además muestra precio por millón). Podés elegir del selector o escribir un id a mano.
- **Tokens y cuota**: consumo local del día, restante estimado contra tu **presupuesto diario**, últimas cabeceras `x-ratelimit-*` recibidas y, en OpenRouter, saldo real con **Consultar saldo**. Gemini no expone cuota restante por API: se controla con el contador local + presupuesto.

#### Modelos locales (Ollama) — opcional

El plugin sigue usando **Gemini** por defecto; si querés privacidad total o trabajar sin internet, podés elegir el proveedor **Ollama local** sin tocar la configuración de Gemini (cada proveedor guarda su clave, URL y modelo):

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

1. Abrí el panel (ícono de estetoscopio o comando **Abrir Evolución AI**). Arriba están las camas (`C1: PÉREZ, JUAN`…), **+ Cama**, el menú **⋯** de la cama y las acciones nativas de la cabecera (plantilla, ronda y ajustes).
2. En **Datos** (carga de datos): elegí la cama, escribí el paciente (opcional; actualiza el nombre del chip), y pegá las evoluciones. Podés usar **+ Pegar** (lee el portapapeles y anexa) o mantener presionado en el cuadro. **Fotos** abre la galería. Debajo se ve la estimación de tokens de entrada.
3. Tocá **Procesar** en la barra inferior. Al terminar, el panel **salta solo a EVO**.
4. Navegá con la barra única **Datos · DX · EVO · PLAN · Enviar** (cada pestaña con punto de estado: verde OK, ámbar cerca del límite, rojo excedido). En las columnas, la barra inferior ofrece **Acortar** (solo si excede), **Copiar** y **Compartir** (hoja nativa de Android).
5. **Copiar** deja la columna en `Copiado ✓` hasta que la edites o reproceses. **Enviar** muestra la revisión colapsable y el texto plano con **Copiar todo**, **Expandir** y el envío (Compartir / WhatsApp / Correo).
6. Para varios pacientes: en el menú de ronda (cabecera `⋯`) → **Procesar pendientes** procesa en cola las camas modificadas; **Detener** corta entre camas. Exportá todo desde el mismo menú. El menú de la cama permite fijar **Plantilla de esta cama…**.
7. Al día siguiente: en el menú **⋯** de la cama → **Nuevo día**: la evolución de ayer queda como base en **Entrada**, se limpian columnas y fotos, y solo agregás las novedades.

### En escritorio

La barra de herramientas mantiene los accesos directos (**Procesar**, **+ Pegar**, **Adjuntar fotos**, **Acortar**, **Procesar todas**, **Exportar todo**, **Límites de texto**), las tres columnas se ven en paralelo y los menús **⋯** / **Ronda ⋯** siguen disponibles con el resto de las acciones. **WhatsApp** y **Correo** abren la app correspondiente con el texto listo (en móvil se reemplazan por **Compartir**).

## Móvil (Android / iOS)

Diseñado para usarse con una mano en un Pixel 9 (viewport de 412 px), con container queries (el layout reacciona al ancho del panel, no solo al de la pantalla) y todas las reglas móviles al final de la hoja de estilos:

- **Barra única de 5 pestañas**: `Datos · DX · EVO · PLAN · Enviar` (32 px de alto, sticky arriba), en lugar de dos niveles de pestañas. En cada columna la pestaña activa ocupa el panel (`EVO` con ~46 vh de alto y texto de 15 px).
- **Sin choque con la barra flotante de Obsidian**: en `body.is-mobile`/`.is-phone` la barra inferior del plugin se ancla por encima de la navbar usando las variables de geometría de Obsidian (`--navbar-height`, `--navbar-bottom-offset`): `bottom: calc(reserva + 8px)` y el panel reserva `reserva + 64px` abajo, así que `Copiar`/`Procesar` nunca quedan tapados por la píldora ni el botón `+` de Obsidian.
- **Barra inferior** en la zona del pulgar: en Datos → **+ Pegar**, **Fotos**, **Procesar**; en columnas/Enviar → **Acortar** (si excede), **Copiar**, **Compartir** (36 px de alto). Durante "Procesar pendientes" aparece **Detener**.
- **Revisión colapsable**: chip de 32 px que se despliega al tocar; en móvil el texto plano oculta su subtítulo para ganar espacio.
- **Menús nativos de Obsidian** (cabecera `layout-template` y `⋯`): plantilla de la cama, ronda, procesar, exportar, límites y ajustes salen de la pantalla principal.
- **Controles compactos**: chips de cama y botones de 30–36 px (antes 40–44), chips de modelo/plantilla ocultos en móvil (están en los menús), inputs de 16 px para que el teclado no haga zoom.
- **Fotos**: se recomprimen a JPEG ≤1800 px en el teléfono con `createImageBitmap` + `toBlob` y aviso `Preparando foto 2/4…`; **Fotos** abre la galería / selector de archivos (no la cámara): sacá la foto con la cámara y elegila desde Google Fotos.
- **Compartir nativo** (`navigator.share`) para cama y para Exportar todo; si el WebView no lo soporta, cae a copiar + aviso o a `wa.me` / `mailto:`.
- **Portapapeles**: **+ Pegar** intenta leerlo; si Android lo bloquea, muestra un aviso y deja el foco en el cuadro para pegar a mano. También existe el comando **Procesar texto del portapapeles** (espera a que el panel termine de cargar antes de pegar y procesar).

## Imágenes y OCR

Las fotos se envían al modelo de visión configurado: es lo que mejor lee laboratorios y tablas, pero implica que la imagen sale de tu dispositivo hacia ese proveedor. Si más adelante querés una alternativa sin conexión (OCR local), se puede agregar como opción.

Para que las fotos se lean bien: tomalas con la cámara del teléfono (no captura de pantalla comprimida), con el papel plano y buena luz, y subilas desde la galería con **Adjuntar fotos**. El plugin las recomprime a JPEG (máx. 1800 px) antes de enviarlas y de guardarlas.

## Privacidad

- No hay servidor propio, ni telemetría, ni analítica.
- El texto pegado y las fotos adjuntas se envían únicamente al proveedor de IA que configures (por defecto, Google Gemini). Revisá su política de datos.
- La API key se guarda en `data.json` dentro de `.obsidian/plugins/evolucion-ai/`. Si sincronizás el vault, ese archivo viaja con tu sincronización.
- Las notas guardadas contienen datos clínicos sensibles: la confidencialidad depende de tu dispositivo, tu vault, tu sincronización y tu institución.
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
  handoffView.ts  Vista "Entrega de guardia" (tabla editable, generar con IA, copiar/compartir/guardar)
  settings.ts   Ajustes del plugin (proveedor, modelos, tokens, plantillas, columnas, backup)
styles.css      Estilos del panel (base primero, reglas móviles al final)
mockup/         Mockup interactivo para validar la UI sin Obsidian (panel.html + app.js)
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
2. Creá un release con tag `0.7.7` (debe coincidir con `version` del manifest) y adjuntá `main.js`, `manifest.json`, `styles.css`. El workflow `.github/workflows/release.yml` lo arma al pushear el tag.
3. Entrá a [community.obsidian.md](https://community.obsidian.md/), conectá GitHub, elegí el repo y completá el formulario de envío. La revisión automática corre en cada versión.

## Licencia

MIT.
