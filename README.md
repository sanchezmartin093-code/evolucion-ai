# Evolución AI (plugin para Obsidian)

Pega todas las evoluciones médicas previas de un paciente (texto plano, desordenadas) y, si hace falta, adjunta fotos de laboratorios o estudios. Una IA lo consolida y devuelve **tres columnas listas para copiar**: **Diagnóstico**, **Evolución** y **Plan**, todo en MAYÚSCULAS, dentro de límites configurables por columna, con contador en vivo y botón de acortar. También guarda el resultado como nota en tu vault, junto con las fotos adjuntas.

> Herramienta de documentación. El resultado es un borrador: revisalo siempre antes de copiarlo a la historia clínica o enviarlo. No es un dispositivo médico ni un sistema certificado.

## Qué hace

- **Procesar texto pegado**: ordena cronológicamente el material, consolida el estado actual y redacta las tres columnas con el formato pedido.
- **Diagnóstico**: diagnósticos activos, uno por línea (`- `), de mayor a menor importancia clínica.
- **Evolución**: por sistemas, en orden fijo (neurológico, hemodinámico, respiratorio, infeccioso, renal, hematológico, metabólico, abdomen, quirúrgico), con los estudios como sub-ítems `* ESTUDIO FECHA: HALLAZGO`, ubicados en el sistema que corresponde (hemograma y coagulación en HEMATOLÓGICO; perfil lipídico, glucemia y función tiroidea en METABÓLICO; etc.).
- **Cambios del día por sistema y días clínicos**: cada sistema de la Evolución arranca directamente con lo nuevo respecto de las notas previas (si no hay cambios en ese sistema, `SIN CAMBIOS`), sin línea general de cambios. La Evolución también arranca con `- DÍA X DE INTERNACIÓN / DÍA X DE ANTIBIÓTICO` cuando las fechas lo permiten. Ambos se pueden apagar en Ajustes.
- **Plan**: un ítem por diagnóstico, en el mismo orden, con solo lo documentado.
- **Todo en MAYÚSCULAS**: el plugin lo fuerza en código sobre cada columna antes de mostrarla, copiarla o guardarla.
- **Límites por columna** (caracteres o palabras), configurables. Contador en vivo `1842 / 2500 caracteres · FALTAN 658` (o `SOBRAN 120`). Si una columna se pasa, el plugin hace una pasada extra de IA para acortarla conservando diagnósticos, fechas, valores alterados, dosis y plan; también hay botón **Acortar** manual. Los límites también se editan al vuelo desde el botón **Límites de texto** del panel.
- **Texto plano para enviar**: debajo de las columnas, un bloque con las tres una debajo de la otra, botón **Copiar todo**, botón **Expandir** (vista completa en una ventana) y un campo opcional **Paciente / cama / servicio** que se antepone al texto y a la nota guardada.
- **Checklist antes de enviar** (sin IA): avisos automáticos por sistemas faltantes o "SIN DATOS REGISTRADOS", diagnósticos sin ítem en el plan, estudios con "FECHA NO LEGIBLE" y "PENDIENTE".
- **Ampliar fotos**: un clic en la miniatura abre la imagen ampliada; otro clic acerca o aleja.
- **Fotos de estudios con visión**: adjuntá fotos de laboratorio, ecografía, TAC, etc. (desde la galería o el archivo). La IA extrae valores, unidades y rangos del propio informe, y consigna hallazgos como `LEUCOCITOSIS: LEUCOCITOS 12.400/MM³` en el sistema que corresponda.
- **Fechas de estudios**: siempre la fecha de realización del estudio. La IA la lee de la imagen; si no se puede leer escribe `FECHA NO LEGIBLE` y no inventa. Podés fijarla a mano con el campo "Fecha del estudio" de cada imagen.
- **Camas (pestañas)**: una pestaña por cama con el formato `C1: PÉREZ, JUAN`, `C2: GÓMEZ, ANA`, … (si la cama no tiene paciente, solo `C1`). Cada cama tiene su propio borrador (texto pegado, paciente, columnas y fotos) y su propia nota al procesar (`C1 - Evolución AAA...md`). Se agregan con **+ Cama**, se mueven con **← →**, y la activa se puede **Renombrar** o **Borrar** (con confirmación). Pensado para las 6–10 camas de una terapia.
- **Procesar todas**: procesa en cola todas las camas que tengan texto o fotos, con barra de progreso y estado (`Procesando C2: GÓMEZ, ANA (2/3)…`); al terminar resume procesadas y errores por cama.
- **Enviar por WhatsApp o correo**: botones **WhatsApp** y **Correo** en el bloque de texto plano que abren WhatsApp (`wa.me`) o el cliente de correo (`mailto:`) con el texto de la cama activa ya cargado y el asunto `C1 — PÉREZ, JUAN`. No envían solos: abren con el mensaje listo para confirmar.
- **Backup y restauración** (Ajustes → Backup de camas): **Exportar JSON** guarda todas las camas con borradores, columnas y fotos en `Evoluciones/Exportadas/Backup camas <fecha>.json`; **Importar JSON** pide confirmación ("¿Reemplazar camas?") y reemplaza las camas actuales con las del archivo.
- **Exportar todo**: reúne todas las camas con evolución procesada, una debajo de la otra (`=== CAMA 1 ===`, paciente, diagnóstico, evolución, plan), con **Copiar todo** y **Guardar .md** en `Evoluciones/Exportadas/`.
- **Guardar en el vault**: nota `Evoluciones/CAMA X - Evolución AAAA-MM-DD HH-MM.md` con las tres columnas, el texto original y las fotos en `Evoluciones/adjuntos/`.
- **Borrador persistente**: cada cama guarda su texto, paciente, fotos y columnas en el dispositivo (IndexedDB) mientras trabajás; si Obsidian se reinicia o Android cierra la app al ir a la galería, el panel restaura la cama activa (y las demás al cambiar de pestaña). **Limpiar** borra el borrador de la cama activa.
- **Robustez**: la llamada a la IA tiene timeout (120 s) con aviso claro; si la respuesta llega mal formada se pide una vez más el JSON corregido antes de mostrar error; el acortado automático hace una sola pasada (lo que siga sobrando queda para el botón **Acortar**).
- **Copiar por columna** con un clic.

## Instalación

### Desde el directorio de la comunidad (cuando esté publicado)

Ajustes → Complementos de la comunidad → Explorar → buscar **Evolución AI** → Instalar → Activar.

### Manual

1. Descargá `main.js`, `manifest.json` y `styles.css` de la última release.
2. Copialos en `<tu-vault>/.obsidian/plugins/evolucion-ai/`.
3. Recargá Obsidian y activá el plugin en Ajustes → Complementos de la comunidad.

### Desarrollo

```bash
npm install
npm run dev     # build en watch
npm test        # tests de la lógica pura (parseo, contadores, prompts)
npm run build   # typecheck + build de producción (main.js)
```

## Configuración

### Proveedor de IA

Funciona con cualquier API **compatible con OpenAI** (`/chat/completions`).

| Proveedor | URL base | Modelo (ejemplo) |
| --- | --- | --- |
| **Google Gemini (por defecto)** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| OpenRouter | `https://openrouter.ai/api/v1` | el que elijas |
| Ollama local | `http://localhost:11434/v1` | modelo local con visión |

Para Gemini: creá una API key en Google AI Studio, pegala en Ajustes → Evolución AI → **API key** y usá **Probar conexión**. La clave se guarda solo en `data.json` de este plugin, en tu dispositivo. El modelo debe tener **visión** para leer las fotos.

### Columnas y límites

Por cada columna podés editar:

- **Título** (se muestra en el panel y en la nota).
- **Instrucción** para la IA.
- **Límite** numérico y unidad (**caracteres** o **palabras**). `0` = sin límite.

Valores iniciales (editables): Diagnóstico 500 caracteres, Evolución 2500, Plan 1000. No hace falta adivinar el límite exacto del sistema del hospital: ajustalo probando.

### Opciones

- **Acortar automáticamente**: si una columna excede su límite, se hace una segunda pasada de IA para comprimirla sin perder lo crítico.
- **Empezar cada sistema con lo nuevo**: en la Evolución, cada sistema empieza con los cambios del día (si los hay) o con `SIN CAMBIOS`.
- **Días clínicos**: agrega `DÍA X DE INTERNACIÓN / DÍA X DE ANTIBIÓTICO` cuando las fechas del texto lo permiten.
- **Guardar nota en el vault**: activado por defecto; las fotos se guardan en `adjuntos/` y se embeben en la nota.
- **Carpeta de notas**: por defecto `Evoluciones`.
- **Instrucciones adicionales**: se agregan al final del prompt del sistema.

## Uso

1. Abrí el panel con el ícono de estetoscopio en la barra lateral, el comando **Evolución AI: Abrir Evolución AI**, o **Procesar texto del portapapeles** (copia primero el texto y ejecuta el comando). Elegí la cama en las pestañas de arriba (o agregá una con **+ Cama**); cada cama recuerda lo suyo.
2. Pegá las evoluciones (desordenadas y repetidas están bien).
3. Opcional: **Adjuntar fotos** → elegí una o más imágenes de estudios. Podés poner la fecha de realización de cada una en su tarjeta; si la dejás vacía, la IA intenta leerla de la imagen.
4. **Procesar**.
5. Revisá las tres columnas (son editables), mirá el contador y, si hace falta, **Acortar**.
6. **Copiar** cada columna y pegarla en el sistema/WhatsApp/correo, o usar **WhatsApp** / **Correo** para abrir la app con el texto plano de la cama listo para enviar.
7. Para la recorrida completa, **Procesar todas** corre todas las camas en cola con barra de progreso.
8. Cuando terminaste, **Exportar todo** arma todas las camas una debajo de la otra: **Copiar todo** o **Guardar .md**.

## Móvil (Android / iOS)

- Una sola columna de ancho completo (las 3 columnas se apilan) y controles táctiles de ~40 px para usar con el pulgar (probado en viewport de 412 px, tamaño de Pixel 9).
- **Adjuntar fotos** abre la galería / selector de archivos del sistema (no la cámara): sacá la foto con la app de cámara y elegila desde Google Fotos. Las imágenes se recomprimen a JPEG ≤1800 px en el teléfono antes de enviarse.
- El texto plano tiene **Expandir** para verlo completo y **Copiar todo** para pegar en WhatsApp o correo.
- En Obsidian móvil, asigná un atajo o usá el comando **Procesar texto del portapapeles**; si Android bloquea la lectura del portapapeles, el panel muestra un aviso y se pega a mano.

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
  main.ts       Plugin: ciclo de vida, comandos, vista, guardado de la nota
  view.ts       Panel nativo (ItemView): entrada, fotos, contadores, checklist, copiar, acortar
  pipeline.ts   Flujo IA → parseo → mayúsculas → acortado (testeable, con chat inyectado)
  core.ts       Lógica pura: límites, parseo de JSON, checklist, config de columnas
  prompt.ts     Prompts de sistema/usuario para procesar y acortar
  ai.ts         Cliente OpenAI-compatible (requestUrl) con timeout
  draft.ts      Borradores por cama en IndexedDB (texto, fotos, columnas)
  images.ts     Lectura y recompresión de fotos (JPEG)
  notes.ts      Guardado de nota y adjuntos en el vault
  settings.ts   Ajustes del plugin
tests/core.test.ts
tests/pipeline.test.ts
```

## Publicar en el directorio de Obsidian

1. Creá el repo en GitHub (que tenga `manifest.json` en la rama por defecto; el `id` no puede contener "obsidian" ni terminar en "plugin").
2. Creá un release con tag `0.1.0` (debe coincidir con `version` del manifest) y adjuntá `main.js`, `manifest.json`, `styles.css`. El workflow `.github/workflows/release.yml` lo arma al pushear el tag.
3. Entrá a [community.obsidian.md](https://community.obsidian.md/), conectá GitHub, elegí el repo y completá el formulario de envío. La revisión automática corre en cada versión.

## Licencia

MIT.
