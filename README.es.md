# Evolucion AI

[English](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/README.md) · [Español](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/README.es.md)

![Obsidian 1.11.4+](https://img.shields.io/badge/Obsidian-1.11.4%2B-7c3aed?style=flat-square)
![Escritorio y móvil](https://img.shields.io/badge/Escritorio%20y%20m%C3%B3vil-compatible-0f172a?style=flat-square)
![Licencia MIT](https://img.shields.io/badge/licencia-MIT-22c55e?style=flat-square)
![Última versión](https://img.shields.io/github/v/release/sanchezmartin093-code/evolucion-ai?style=flat-square)

**Evolucion AI** es un plugin comunitario, gratuito y open source para Obsidian que convierte notas clínicas pegadas y fotos de laboratorio en columnas listas para copiar — **Diagnóstico**, **Evolución** y **Plan** — y arma una tabla de entrega de guardia exportable a Word.

![Flujo de Evolucion AI: pegar una nota clínica y una foto de laboratorio, procesar, revisar las tres columnas y copiar](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/01-hero-workflow.gif)

> **Herramienta de documentación clínica.** El resultado es un borrador: revisalo siempre contra la fuente antes de copiarlo a la historia clínica. Este plugin **no es un dispositivo médico**, no está certificado y no garantiza por sí solo cumplimiento HIPAA/GDPR. La IA puede equivocarse: verificá números, fechas, fármacos y dosis.

## Por qué Evolucion AI

- **Seguridad clínica primero** — guardianes deterministas controlan días clínicos, reubican estudios, corrigen grafías de fármacos y marcan o eliminan datos sin respaldo en la fuente. El modo revisión inline resalta números, fechas, fármacos y diagnósticos sin respaldo antes de copiar.
- **Pensado para la recorrida** — pestañas por cama, un borrador por paciente, procesamiento en cola, borradores persistentes, listas de Recorrida y Pendientes, y una entrega de guardia continua.
- **Entrega en un clic** — una fila por cama (Cama · Datos de afiliación · Diagnósticos · Tratamiento · Planes) exportable a Word `.docx`, nota Markdown, portapapeles, WhatsApp o correo.
- **Privacidad a tu manera** — usá tu propia API key con Gemini, OpenAI, OpenRouter o un endpoint personalizado, o corré **100% local/offline con Ollama** (por ejemplo MedGemma). Las API keys viven en SecretStorage de Obsidian; sin telemetría ni servidores propios del plugin.

## De notas crudas a columnas listas

| Vos traés | Evolucion AI te devuelve |
| --- | --- |
| Notas desordenadas y fotos de laboratorio | **DIAGNÓSTICO · EVOLUCIÓN · PLAN**, consolidadas cronológicamente y listas para copiar |
| Una sala con varias camas | Un borrador editable por cama, procesamiento en cola, historial y deshacer por cama |
| Decisiones de la recorrida | Notas de **Recorrida** y listas de **Pendientes** que esperan una actualización explícita de la IA |
| Un cambio de guardia | Una **Entrega de guardia** editable exportable a `.docx` estándar o `.md` |

## Cómo funciona

### 1. Instalá y conectá

Instalá **Evolucion AI** desde el directorio de complementos de Obsidian (o BRAT/manual) y elegí **Usar nube** (Gemini, OpenAI, OpenRouter o personalizado) o **Usar Ollama local**. El onboarding de 3 pasos te guía por la conexión del proveedor, un caso de ejemplo ficticio y tu primera nota.

![Onboarding de primeros pasos de Evolucion AI con tres pasos guiados](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/02-onboarding-setup.png)

### 2. Pegá notas y adjuntá fotos

Abrí el panel desde la cinta o el buscador de comandos. En **Datos**, completá el campo opcional **PACIENTE**, pegá las evoluciones previas y agregá fotos de laboratorio o estudios con **Cargar desde Google Fotos o galería**. La estimación de tokens y costo se actualiza antes de enviar nada.

![Pestaña Datos con paciente, notas clínicas pegadas, foto sintética de laboratorio y estimación de tokens](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/03-input-and-photos.png)

### 3. Procesá y revisá

Tocá **Procesar**. El plugin arma **DX**, **EVO** y **PLAN** en mayúsculas con límites configurables por columna, acortado automático y guardianes deterministas. Activá **Modo revisión** para resaltar datos sin respaldo inline y abrí **Historial** para comparar versiones línea por línea y restaurar cualquier borrador anterior.

![Modo revisión de Evolucion AI resaltando un valor sin respaldo, con historial de versiones y líneas agregadas por IA](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/04-review-and-history.png)

### 4. Prepará la recorrida y los pendientes

Usá **Recorrida** para las decisiones de la recorrida médica y **Pendientes** para una lista por cama con casillas hechas/no hechas. Las ediciones locales nunca llaman a la IA: la cama queda desactualizada y espera una acción explícita **Actualizar con IA** o **Procesar**. Los pendientes hechos aparecen en la columna Planes de la entrega bajo `- PENDIENTES REALIZADOS`.

![Notas de Recorrida y lista de Pendientes con un ítem hecho en una cama](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/05-round-and-pendientes.png)

### 5. Armá la entrega de guardia

Abrí **Entrega de guardia**, tocá **Generar**, editá cualquier celda inline y exportá **Word** (`.docx`), **Nota** (`.md`), **Copiar**, **WhatsApp** o **Email**. La tabla mantiene fija la columna Cama en móvil y admite scroll horizontal y pantalla completa/giro.

![Vista de entrega de guardia de Evolucion AI generando tres camas y mostrando acciones de copiar/exportar](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/06-handoff-export.gif)

### 6. Usalo en el teléfono

El panel y la entrega están diseñados para usarse con una mano: barra de herramientas en una fila, pestañas con scroll horizontal, objetivos táctiles de 44 px, borradores persistentes y cabecera colapsable al scrollear.

![Panel móvil y entrega de guardia de Evolucion AI lado a lado](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/07-mobile-overview.png)

## Funciones

**Salida clínica**
- Diagnóstico, Evolución y Plan en mayúsculas, estilo médico en español, con límites por columna en caracteres o palabras y contadores en vivo.
- Plantillas incluidas (**Clínica Médica — Formato Martín**, Clínica Clásica, UTI, Cirugía, Guardia SOAP) y plantillas propias guardadas como notas `.md` en tu vault, con plantilla por cama.
- Visión para fotos de laboratorio y estudios; la fecha del estudio se lee de la imagen o se puede fijar a mano.
- Guardianes deterministas para días clínicos, reubicación de estudios, grafía de fármacos y respaldo en el texto fuente.

**Seguridad y control**
- Modo revisión inline, confirmación antes de copiar/compartir si quedan datos sin respaldo, e historial por cama con diff de líneas y deshacer.
- Texto plano editable sincronizado en ambos sentidos con las tres columnas.
- Actualizaciones explícitas de la IA para Recorrida/Pendientes (sin llamadas ocultas), aviso de presupuesto diario de tokens y chip de costo estimado.
- Atajos: `Ctrl/Cmd+Enter` procesar · `Alt+N` nuevo día · `Alt+E` entrega · `Alt+R` modo revisión · `Alt+Z` deshacer.

**Camas y flujo de trabajo**
- Un borrador por paciente/cama (`C1: PÉREZ, JUAN`): agregar, renombrar, reordenar arrastrando, limpiar, borrar, doble clic/toque para renombrar y **Nuevo día** para arrastrar la evolución anterior.
- Procesamiento en cola de camas pendientes o de todas de nuevo, con progreso, detener al terminar la cama actual y estado por cama.
- Borradores locales en IndexedDB; notas y exportaciones en `Evoluciones/`; backup/restauración JSON desde Ajustes.

**Salidas e integración**
- Copiar por columna (`Copiado ✓` persistente), texto plano editable, **Copiar todo**, compartir nativo, WhatsApp y correo.
- Word `.docx` (Office Open XML real, A4 horizontal, márgenes de 8 mm, autoajuste a una hoja), nota Markdown, portapapeles, WhatsApp y correo para la entrega.
- Interfaz bilingüe (español/inglés/automático) y accesibilidad: foco visible, estado `aria-live`, barra de progreso semántica y respeto por `prefers-reduced-motion`.

## Instalación

Requiere **Obsidian 1.11.4 o superior** (escritorio y móvil) porque las API keys se guardan en SecretStorage de Obsidian.

- **Complementos de la comunidad**: *Ajustes → Complementos de la comunidad → Explorar* → buscar **Evolucion AI** → **Instalar** → **Activar**.
- **BRAT**: agregar `sanchezmartin093-code/evolucion-ai` como plugin beta.
- **Manual**: descargar `main.js`, `manifest.json` y `styles.css` de la [última release](https://github.com/sanchezmartin093-code/evolucion-ai/releases/latest) y copiarlos en `<vault>/.obsidian/plugins/evolucion-ai/`.

## Inicio rápido

1. Abrí **Ajustes → Evolucion AI**.
2. Elegí un **Proveedor**, pegá tu API key (se guarda en SecretStorage) o seleccioná **Ollama local**, elegí modelo y tocá **Probar conexión**. Para uso offline total, usá Ollama en `http://localhost:11434/v1` — sin API key.
3. Abrí el panel desde la cinta (estetoscopio) o el comando **Abrir Evolución AI**.
4. Opcional: tocá **Cargar ejemplo** para cargar un paciente ficticio.
5. En **Datos**, pegá las notas en el cuadro de evoluciones previas, agregá fotos con **Cargar desde Google Fotos o galería** y tocá **Procesar**. Usá **Recorrida** y **Pendientes** por cama.
6. Revisá **DX**, **EVO** y **PLAN**; editá, acortá, copiá o compartí.
7. Abrí **Entrega de guardia**, tocá **Generar**, revisá/editá la tabla y exportá **Word** o **Nota**.

### Proveedores

| Proveedor | URL base | API key |
| --- | --- | --- |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | requerida (Google AI Studio) |
| OpenAI | `https://api.openai.com/v1` | requerida |
| OpenRouter | `https://openrouter.ai/api/v1` | requerida |
| Ollama local | `http://localhost:11434/v1` | no requiere |
| Personalizado | cualquier endpoint `https://` (HTTP solo localhost/LAN) | según el caso |

## Privacidad, uso de red y almacenamiento

- **Sin telemetría, anuncios, analytics ni cuentas o servidores propios del plugin.**
- **Uso de red:** al procesar notas, generar una entrega, probar la conexión o actualizar modelos, el texto y las imágenes se envían al proveedor configurado. Los endpoints remotos deben usar **HTTPS**; HTTP plano solo se acepta para localhost, Ollama local o direcciones privadas de tu LAN. El primer envío clínico a un host remoto muestra un modal de consentimiento que nombra ese host; la aceptación se recuerda por host. Los endpoints locales/LAN nunca preguntan.
- **API keys:** se guardan en **SecretStorage de Obsidian** (fuera de `data.json` y de Obsidian Sync). Las claves antiguas de `data.json` se migran automáticamente y se eliminan.
- **Datos locales:** notas y exportaciones quedan en tu vault (`Evoluciones/` por defecto, incluyendo `.docx`, `.md` y backups JSON); los borradores y fotos pendientes en IndexedDB del dispositivo; las preferencias en `data.json`.
- **Portapapeles:** la lectura ocurre solo con el comando **Procesar texto del portapapeles**; la escritura al tocar **Copiar** / **Copiar todo**. **WhatsApp** y **Email** abren enlaces `wa.me` / `mailto:`.
- **Datos sensibles:** no envíes datos identificables de pacientes a servicios de IA de terceros salvo que tu institución lo permita. Para datos sensibles usá Ollama local o un endpoint aprobado; nunca incluyas datos de pacientes ni API keys en reportes de bugs.
- Detalle completo: [PRIVACY.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/PRIVACY.md) · [SECURITY.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/SECURITY.md) · [Guía de datos y privacidad](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/DATA-AND-PRIVACY.md).

## Preguntas frecuentes

**¿Qué es Evolucion AI?**
Evolucion AI es un plugin open source de documentación clínica para Obsidian. Consolida notas médicas pegadas y fotos de laboratorio en tres columnas estructuradas — Diagnóstico, Evolución y Plan — y arma una tabla de entrega de guardia exportable a Word `.docx` o Markdown.

**¿Para quién es?**
Médicos, residentes, hospitalistas y equipos clínicos que documentan la recorrida en Obsidian. Es especialmente útil para flujos en español: las plantillas incluidas generan notas clínicas en mayúsculas y la interfaz se puede cambiar entre español e inglés.

**¿Se puede usar offline o con un modelo de IA local?**
Sí. Elegí **Ollama local** (por ejemplo MedGemma) para trabajar solo en tu equipo o en tu red, sin API key. Los proveedores en la nube son opcionales: Google Gemini, OpenAI, OpenRouter o cualquier endpoint HTTPS compatible con OpenAI.

**¿Funciona en español?**
Sí. La interfaz admite español, inglés o idioma automático, y las plantillas incluidas generan notas médicas en español como **Clínica Médica — Formato Martín**, Clínica Clásica, UTI, Cirugía y Guardia SOAP.

**¿Reemplaza el juicio clínico o la historia clínica?**
No. El resultado es un borrador y el plugin no es un dispositivo médico. Revisá siempre la fuente y verificá números, fechas, fármacos y dosis antes de copiar a la historia clínica; el modo revisión inline y los guardianes deterministas ayudan en esa verificación.

**¿Cómo se manejan los datos de pacientes?**
No hay telemetría ni servidor propio del plugin. Las notas y exportaciones quedan en tu vault, los borradores pendientes en IndexedDB y las API keys en SecretStorage de Obsidian. Si usás un proveedor en la nube, el texto y las imágenes se envían al proveedor configurado; los endpoints locales/LAN quedan en tu dispositivo o red.

**¿Qué proveedores y modelos son compatibles?**
Google Gemini, OpenAI, OpenRouter, Ollama local (como MedGemma) y endpoints personalizados compatibles con OpenAI. Cada proveedor guarda su propia URL, modelo y API key.

## Guías

- [Primeros pasos](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/GETTING-STARTED.md) — instalación, idioma, proveedores, Ollama, caso de ejemplo, primer flujo
- [Flujo diario](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/WORKFLOW.md) — camas, entrada, procesamiento, resultados, notas/borradores, backups, móvil, exportaciones
- [Plantillas clínicas](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/TEMPLATES.md) — plantillas incluidas/propias, reglas de estudios, guardianes
- [Proveedores y modelos](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/PROVIDERS.md) — presets, listas de modelos, Ollama local/LAN, seguridad de endpoints, errores
- [Entrega de guardia](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/HANDOFF.md) — columnas, generación, navegación, `.docx`/`.md`/compartir
- [Solución de problemas y FAQ](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/TROUBLESHOOTING.md) · [FAQ](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/FAQ.md)
- [Guía de desarrollo](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/DEVELOPMENT.md) — arquitectura, mapa de módulos, tests, i18n, CSS, release, QA manual
- [CHANGELOG.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/CHANGELOG.md) · [CONTRIBUTING.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/CONTRIBUTING.md)

## Desarrollo

```bash
npm install
npm run dev          # esbuild watch
npm run typecheck    # tsc --noEmit
npm test             # tests unitarios Vitest
npm run build        # typecheck + bundle de producción (main.js)
npm run e2e          # Playwright E2E (mockup + fixtures con styles.css real)
npm run smoke:obsidian  # smoke opcional en Obsidian real (requiere Obsidian instalado)
```

- Cero dependencias de runtime; la única importación externa es `obsidian`.
- Las capturas y GIFs del README se generan desde una instancia real y aislada de Obsidian con datos sintéticos y un servidor local que simula la IA: `node scripts/capture-readme-assets.mjs`.
- Ver [docs/DEVELOPMENT.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/DEVELOPMENT.md) para arquitectura y proceso de release.
- Nunca uses datos reales de pacientes en tests, capturas ni issues.

## Licencia

MIT © 2026 Martin Sanchez. Ver [LICENSE](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/LICENSE).
