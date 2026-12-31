"use strict";
var EvolucionShared = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/mockupShared.ts
  var mockupShared_exports = {};
  __export(mockupShared_exports, {
    appendEvoExtras: () => appendEvoExtras,
    buildDonePendingHandoffBlock: () => buildDonePendingHandoffBlock,
    buildEvoExtrasBlock: () => buildEvoExtrasBlock,
    cleanRetrospectivePlan: () => cleanRetrospectivePlan,
    columnsEqual: () => columnsEqual,
    concisePlanesFromPlan: () => concisePlanesFromPlan,
    condensePlan: () => condensePlan,
    diffColumns: () => diffColumns,
    ensureConciseHandoffPlanes: () => ensureConciseHandoffPlanes,
    estimateCostUsd: () => estimateCostUsd,
    formatUsd: () => formatUsd,
    groundingViolations: () => groundingViolations,
    hasChanges: () => hasChanges,
    joinHandoffPlanes: () => joinHandoffPlanes,
    planOrientationViolations: () => planOrientationViolations,
    processingSignature: () => processingSignature,
    pushHistory: () => pushHistory,
    stripPendingBlockFromPlanes: () => stripPendingBlockFromPlanes,
    syncAfiliacionWithPatient: () => syncAfiliacionWithPatient,
    syncPatientWithAfiliacion: () => syncPatientWithAfiliacion
  });

  // src/i18n.ts
  var currentLanguage = "es";
  var EN = {
    "Abrir Evoluci\xF3n AI": "Open Evoluci\xF3n AI",
    "Abrir entrega de guardia": "Open ward handoff",
    "Abr\xED Ajustes \u2192 Evoluci\xF3n AI.": "Open Settings \u2192 Evoluci\xF3n AI.",
    "El portapapeles est\xE1 vac\xEDo.": "The clipboard is empty.",
    "Entrega de guardia": "Ward handoff",
    "Evoluci\xF3n AI": "Evoluci\xF3n AI",
    "No se pudo leer el portapapeles. Copia el texto y p\xE9galo en el panel de Evoluci\xF3n AI.": "Could not read the clipboard. Copy the text and paste it into the Evoluci\xF3n AI panel.",
    "Procesar texto del portapapeles": "Process clipboard text",
    "No se pudo guardar la API key en SecretStorage: {error}": "Could not save the API key to SecretStorage: {error}",
    "No se pudo guardar la nota: {error}": "Could not save the note: {error}",
    "El texto supera ~2.000 caracteres: WhatsApp podr\xEDa cortarlo. Qued\xF3 copiado; pegalo en WhatsApp.": "Text exceeds ~2,000 characters: WhatsApp may truncate it. It was copied; paste it into WhatsApp.",
    "El texto supera ~2.000 caracteres: WhatsApp podr\xEDa cortarlo. Copialo o compartilo desde el tel\xE9fono.": "Text exceeds ~2,000 characters: WhatsApp may truncate it. Copy or share it from the phone.",
    "+ Cama": "+ Bed",
    "0 = sin l\xEDmite. Se aplica al instante; si una columna queda por encima, us\xE1 Acortar.": "0 = no limit. Applies instantly; if a column is over the limit, use Shorten.",
    "Acortado. Revis\xE1 el resultado antes de copiar.": "Shortened. Review the result before copying.",
    "Acortar": "Shorten",
    "Ac\xE1 aparece el texto plano; pod\xE9s editarlo y se actualizan las columnas\u2026": "The plain text appears here; you can edit it and the columns update\u2026",
    "Agregar una cama nueva": "Add a new bed",
    "Ajustes del plugin (modelo y plantilla)": "Plugin settings (model and template)",
    "Borrar": "Delete",
    "Borrar cama": "Delete bed",
    "Camas": "Beds",
    "Cancelar": "Cancel",
    "Cargar ejemplo": "Load example",
    "Cargar ejemplo (datos ficticios)": "Load example (fictional data)",
    "Cargar un caso ficticio para probar el panel sin datos reales": "Load a fictional case to try the panel without real data",
    "Carg\xE1 el texto o las fotos y toc\xE1 Procesar; o volv\xE9 a Datos para completarlos.": "Load the text or photos and tap Process; or go back to Data to complete them.",
    "Clic para ampliar la foto": "Click to enlarge the photo",
    "Clic para ampliar o reducir": "Click to zoom in or out",
    "Compartir": "Share",
    "Compartir con las apps del tel\xE9fono": "Share with phone apps",
    "Compartir por WhatsApp": "Share via WhatsApp",
    "Compartir por correo": "Share via email",
    "Compartir todas las camas por WhatsApp": "Share all beds via WhatsApp",
    "Configurar API key": "Configure API key",
    "Copiar": "Copy",
    "Copiar todo": "Copy all",
    "Datos": "Data",
    "Datos sin respaldo en el texto": "Data not found in the source text",
    "Detener la cola al terminar la cama actual": "Stop the queue after the current bed",
    "Detenida por pedido.": "Stopped by request.",
    "Diagn\xF3stico": "Diagnosis",
    "Ejemplo": "Example",
    "Ejemplo cargado (datos ficticios). Configur\xE1 tu API key y toc\xE1 Procesar.": "Example loaded (fictional data). Configure your API key and tap Process.",
    "El resultado aparece ac\xE1\u2026": "The result appears here\u2026",
    "Entrega": "Handoff",
    "Enviar": "Send",
    "Escrib\xED un nombre para la cama.": "Enter a name for the bed.",
    "Evoluci\xF3n": "Evolution",
    "Evoluci\xF3n lista.": "Evolution ready.",
    "Exportar todas las camas": "Export all beds",
    "Exportar todo": "Export all",
    "Falta configurar la API key para procesar.": "Configure the API key to process.",
    "Fecha de realizaci\xF3n del estudio": "Study date",
    "Guardar": "Save",
    "Ir a Datos": "Go to Data",
    "Limpiar": "Clear",
    "Limpiar cama": "Clear bed",
    "L\xCDMITES DE TEXTO POR COLUMNA": "TEXT LIMITS PER COLUMN",
    "L\xEDmites de texto": "Text limits",
    "L\xEDmites restaurados: 500 / 2.500 / 1.000 caracteres.": "Limits restored: 500 / 2,500 / 1,000 characters.",
    "Men\xFA principal": "Main menu",
    "Men\xFA \u25BE": "Menu \u25BE",
    "Men\xFA: cama, ronda, procesar, exportar, ajustes y modo avanzado": "Menu: bed, round, process, export, settings and advanced mode",
    "Men\xFA: cama, nuevo d\xEDa, procesar, exportar, ajustes y modo avanzado": "Menu: bed, new day, process, export, settings and advanced mode",
    "Procesar la cama actual": "Process the current bed",
    "Historial de cambios": "Change history",
    "Deshacer \xFAltimo cambio": "Undo last change",
    "Acortar con IA": "Shorten with AI",
    "Opciones de la secci\xF3n": "Section options",
    "Navegaci\xF3n de Evoluci\xF3n AI": "Evoluci\xF3n AI navigation",
    "Ninguna columna supera su l\xEDmite.": "No column exceeds its limit.",
    "No hay camas con texto o fotos para procesar.": "No beds with text or photos to process.",
    "No hay camas pendientes: todas est\xE1n procesadas con el texto actual.": "No pending beds: all are processed with the current text.",
    "No hay evoluciones procesadas para exportar.": "No processed evolutions to export.",
    "No hay texto para compartir todav\xEDa.": "No text to share yet.",
    "No hay texto para copiar todav\xEDa.": "No text to copy yet.",
    "No hay texto para enviar todav\xEDa.": "No text to send yet.",
    "No se pudo abrir el men\xFA de compartir.": "Could not open the share sheet.",
    "No se pudo abrir el men\xFA de compartir; el texto qued\xF3 copiado.": "Could not open the share sheet; the text was copied instead.",
    "No se pudo copiar autom\xE1ticamente. Selecciona el texto y copialo a mano.": "Could not copy automatically. Select the text and copy it manually.",
    "No se pudo copiar autom\xE1ticamente. Seleccion\xE1 el texto y copialo a mano.": "Could not copy automatically. Select the text and copy it manually.",
    "Nombre de la cama": "Bed name",
    "Nuevo d\xEDa": "New day",
    "Procesar y exportar": "Process and export",
    "Nuevo d\xEDa: pasar la evoluci\xF3n actual como base y empezar una nueva": "New day: use the current evolution as a base and start a new one",
    "Cama movida.": "Bed moved.",
    "Nuevo d\xEDa: la evoluci\xF3n anterior qued\xF3 como base en la entrada. Agreg\xE1 solo las novedades de hoy.": "New day: the previous evolution was loaded as the base in Data. Add only today's updates.",
    "OBSERVACI\xD3N": "ISSUE",
    "OBSERVACIONES": "ISSUES",
    "Opcional: ej. P\xC9REZ, JUAN \u2014 CAMA 12 \u2014 CL\xCDNICA M\xC9DICA": "Optional: e.g. DOE, JANE \u2014 BED 12 \u2014 INTERNAL MEDICINE",
    "Paciente, cama o servicio": "Patient, bed or service",
    "PACIENTE": "PATIENT",
    "Paciente": "Patient",
    "Opcional: ej. P\xC9REZ, JUAN": "Optional: e.g. DOE, JANE",
    "Para revisar y texto plano": "Review and plain text",
    "Pega ac\xE1 todo lo de d\xEDas anteriores \u2014diagn\xF3stico, evoluci\xF3n y plan, de uno o m\xE1s d\xEDas\u2014. Desordenado est\xE1 bien.": "Paste everything from previous days here \u2014diagnosis, evolution and plan, from one or more days. Unstructured is fine.",
    "Pega aqu\xED todas las evoluciones, notas e informes del paciente (texto plano, desordenado est\xE1 bien). Tambi\xE9n puedes adjuntar solo fotos de estudios.": "Paste all the patient's progress notes, notes and reports here (plain text, unstructured is fine). You can also attach study photos only.",
    "Pega el texto o adjunta al menos una foto de estudio.": "Paste the text or attach at least one study photo.",
    "Plantilla cl\xEDnica global": "Global clinical template",
    "Plantilla de esta cama": "Template for this bed",
    "Plantilla de esta cama\u2026": "Template for this bed\u2026",
    "Pod\xE9s editar ac\xE1: al cerrar se actualizan las columnas.": "You can edit here: columns update when you close.",
    "Procesando\u2026": "Processing\u2026",
    "Procesar": "Process",
    "Procesar ahora": "Process now",
    "Procesar en cola las camas pendientes": "Queue pending beds",
    "Procesar pendientes": "Process pending",
    "Procesar todas": "Process all",
    "Procesar todas de nuevo": "Process all again",
    "Renombrar cama": "Rename bed",
    "Restaurar": "Restore",
    "Se detiene al terminar la cama actual\u2026": "Stopping after the current bed\u2026",
    "S\xED, continuar": "Yes, continue",
    "Tiene que quedar al menos una cama.": "At least one bed must remain.",
    "Todas las camas con evoluci\xF3n procesada, una debajo de la otra. Copi\xE1 todo, compart\xED o mand\xE1 por WhatsApp.": "All beds with a processed evolution, one below the other. Copy all, share, or send via WhatsApp.",
    "Todav\xEDa no hay evoluci\xF3n procesada para pasar como base.": "No processed evolution yet to use as a base.",
    "Todav\xEDa no procesaste esta cama": "You haven't processed this bed yet",
    "Ver el texto plano completo": "View full plain text",
    "Texto plano completo": "Full plain text",
    "Abrir nota en el vault": "Open note in vault",
    "Activar l\xEDmites": "Enable limits",
    "Activar o desactivar l\xEDmite": "Enable or disable limit",
    "Activar o desactivar todos los l\xEDmites": "Enable or disable all limits",
    "Activar o desactivar l\xEDmite de {title}": "Enable or disable {title} limit",
    "La nota ya no est\xE1 en el vault.": "The note is no longer in the vault.",
    "\xCDtem de PLAN ya realizado o pasado: {item}": "PLAN item already done or in the past: {item}",
    "PLAN debe ser a futuro; \xEDtem ya realizado o pasado: {token}.": "PLAN must be future-oriented; item already done or in the past: {token}.",
    "En Obsidian abrir\xEDa la nota guardada en una pesta\xF1a nueva.": "In Obsidian this would open the saved note in a new tab.",
    "Ver, copiar o guardar como .md todas las camas": "View, copy or save all beds as .md",
    "cerca del l\xEDmite de contexto del modelo": "near the model context limit",
    "copiar el texto plano": "copy the plain text",
    "\xA1Copiado!": "Copied!",
    "Sin plantilla": "No template",
    "Ver texto plano completo": "View full plain text",
    "Proveedor y modelo": "Provider and model",
    "Proveedor": "Provider",
    "Cada proveedor guarda su propia API key, URL base y modelo. Cambi\xE1 de proveedor sin volver a pegar la clave.": "Each provider keeps its own API key, base URL and model. Switch providers without re-entering the key.",
    "URL base del API": "API base URL",
    "API key de {provider}": "API key for {provider}",
    "Se guarda en el llavero seguro de Obsidian (SecretStorage), fuera de data.json y de Obsidian Sync. Dejala vac\xEDa si us\xE1s Ollama local.": "Stored in Obsidian secure storage (SecretStorage), outside data.json and Obsidian Sync. Leave empty when using local Ollama.",
    "Modelos locales con Ollama (MedGemma 2)": "Local Ollama models (MedGemma 2)",
    "Actualizar modelos": "Refresh models",
    "Actualizando\u2026": "Refreshing\u2026",
    "Actualizar": "Refresh",
    "Actualizar lista de modelos": "Refresh model list",
    "Actualizar modelos\u2026": "Refresh models\u2026",
    "El proveedor no devolvi\xF3 modelos.": "The provider returned no models.",
    "Modelos actualizados: {count}.": "Models refreshed: {count}.",
    "Tokens disponibles y consumo": "Available tokens and usage",
    "Consultar saldo": "Check balance",
    "Presupuesto diario de tokens": "Daily token budget",
    "Temperatura": "Temperature",
    "Qu\xE9 tan creativo es el modelo. Bajo = m\xE1s fiel al texto original.": "How creative the model is. Low = closer to the source text.",
    "Probar conexi\xF3n": "Test connection",
    "Env\xEDa un mensaje m\xEDnimo al modelo para verificar URL, clave y modelo.": "Sends a minimal message to verify URL, key and model.",
    "Probar": "Test",
    "Probando\u2026": "Testing\u2026",
    "Plantillas por especialidad": "Specialty templates",
    "Plantilla activa": "Active template",
    "Eleg\xED la plantilla que define el orden de sistemas y las gu\xEDas de la evoluci\xF3n.": "Choose the template that defines system order and evolution guidance.",
    "Carpeta de plantillas en el vault": "Templates folder in vault",
    "Cada plantilla propia es una nota .md editable en esta carpeta (en la ra\xEDz de la b\xF3veda) y se sincroniza con Obsidian Sync.": "Each custom template is an editable .md note in this folder (at the vault root) and syncs with Obsidian Sync.",
    "Editar o duplicar plantilla": "Edit or duplicate template",
    "Eleg\xED una plantilla para editarla. Las incluidas se pueden duplicar como nota nueva; las del vault se pueden modificar o borrar.": "Pick a template to edit. Built-ins can be duplicated as a new note; vault templates can be modified or deleted.",
    "Guardar como plantilla nueva en el vault": "Save as new template in vault",
    "Guardar cambios": "Save changes",
    "Eliminar del vault": "Delete from vault",
    "Duplicar plantilla": "Duplicate template",
    "Plantilla eliminada.": "Template deleted.",
    "Plantilla actualizada: {name}": "Template updated: {name}",
    "Plantilla guardada en el vault: {path}": "Template saved in vault: {path}",
    "No se pudo guardar la plantilla: {error}": "Could not save the template: {error}",
    "La plantilla necesita al menos un sistema (uno por l\xEDnea).": "The template needs at least one system (one per line).",
    "Nombre de la plantilla": "Template name",
    "Especialidad": "Specialty",
    "Sistemas (uno por l\xEDnea: SISTEMA: gu\xEDa)": "Systems (one per line: SYSTEM: guidance)",
    "Instrucciones de la plantilla (una por l\xEDnea)": "Template instructions (one per line)",
    "Omitir sistemas sin datos": "Omit systems without data",
    "Desactivado: escribe SIN DATOS REGISTRADOS en los sistemas vac\xEDos. Activado: omite la l\xEDnea del sistema vac\xEDo.": "Off: writes SIN DATOS REGISTRADOS for empty systems. On: omits the empty system line.",
    "Escribir en MAY\xDASCULAS": "Write in UPPERCASE",
    "Columnas y l\xEDmites": "Columns and limits",
    "Cada columna tiene su t\xEDtulo, la instrucci\xF3n que recibe la IA y su l\xEDmite m\xE1ximo de extensi\xF3n. L\xEDmite 0 = sin l\xEDmite. El contador del panel muestra cu\xE1nto falta o sobra.": "Each column has a title, the instruction sent to the AI, and a maximum length. Limit 0 = no limit. The panel counter shows remaining or excess length.",
    "Columna {n}: t\xEDtulo": "Column {n}: title",
    "Instrucci\xF3n para la IA": "Instruction for the AI",
    "L\xEDmite": "Limit",
    "L\xEDmite de {title}": "Limit for {title}",
    "Unidad del l\xEDmite de {title}": "Unit for the {title} limit",
    "caracteres": "characters",
    "palabras": "words",
    "Acortar autom\xE1ticamente": "Auto-shorten",
    "Si una columna supera su l\xEDmite, el plugin hace una pasada extra de IA para acortarla, conservando diagn\xF3sticos, fechas, valores alterados, f\xE1rmacos y dosis.": "If a column exceeds its limit, the plugin runs one extra AI pass to shorten it while keeping diagnoses, dates, abnormal values, drugs and doses.",
    "D\xEDas cl\xEDnicos": "Clinical days",
    "Agrega D\xCDA X DE INTERNACI\xD3N / D\xCDA X DE ANTIBI\xD3TICO cuando las fechas del texto lo permiten. Si el texto no alcanza, no se inventa.": "Adds DAY X OF ADMISSION / DAY X OF ANTIBIOTIC when dates in the text allow it. If not enough data, it is not invented.",
    "Empezar cada sistema con lo nuevo": "Start each system with what's new",
    "En la Evoluci\xF3n, cada sistema (neurol\xF3gico, hemodin\xE1mico, etc.) empieza directamente con los cambios respecto de las notas previas, si los hay.": "In Evolution, each system (neurological, hemodynamic, etc.) starts directly with changes from previous notes, if any.",
    "Notas y guardado": "Notes and saving",
    "Guardar nota en el vault": "Save note in vault",
    "Guarda el resultado (3 columnas en may\xFAsculas) junto con el texto original y las fotos adjuntas. Nombre: YY-MM-DD + cama o paciente.": "Saves the result (3 uppercase columns) with the source text and attached photos. Name: YY-MM-DD + bed or patient.",
    "Carpeta de salida en el vault": "Output folder in vault",
    "Carpeta del vault donde se guardan las notas y la subcarpeta adjuntos/.": "Vault folder where notes and the adjuntos/ subfolder are stored.",
    "Instrucciones extra (opcionales)": "Extra instructions (optional)",
    "Se agregan al final del prompt del sistema. \xDAtil para ajustar estilo o agregar reglas propias del servicio.": "Appended to the system prompt. Useful to adjust style or add service-specific rules.",
    "Backup de camas": "Beds backup",
    "Exportar camas a JSON": "Export beds to JSON",
    "Guarda todas las camas con sus borradores, columnas y fotos en Evoluciones/Exportadas/Backup camas <fecha>.json": "Saves all beds with drafts, columns and photos to Evoluciones/Exportadas/Backup camas <date>.json",
    "Exportar JSON": "Export JSON",
    "Importar camas desde JSON": "Import beds from JSON",
    "Reemplaza todas las camas actuales por las del backup. Pide confirmaci\xF3n antes de abrir el archivo.": "Replaces all current beds with the backup. Asks for confirmation before opening the file.",
    "Importar JSON": "Import JSON",
    "\xBFReemplazar camas?": "Replace beds?",
    "Restaurar columnas y opciones": "Restore columns and options",
    "Vuelve a los valores por defecto sin tocar la URL base, las claves, el modelo ni las plantillas.": "Restores defaults without touching base URL, keys, model or templates.",
    "Columnas y opciones restauradas.": "Columns and options restored.",
    "Primeros pasos": "Getting started",
    "Prob\xE1 el plugin con datos ficticios": "Try the plugin with fictional data",
    "Cargar ejemplo en el panel": "Load example in panel",
    "Idioma / Language": "Language",
    "Autom\xE1tico (Obsidian)": "Automatic (Obsidian)",
    "Espa\xF1ol": "Espa\xF1ol",
    "English": "English",
    "Eleg\xED el idioma de la interfaz. El contenido cl\xEDnico generado sigue el idioma de la plantilla y del texto original.": "Choose the interface language. Generated clinical content follows the template and source text language.",
    "Ampliar": "Fullscreen",
    "Girar": "Rotate",
    "Normal": "Normal",
    "Volver": "Back",
    "Volver a Evoluci\xF3n AI para seguir editando": "Back to Evoluci\xF3n AI to keep editing",
    "Buscar\u2026": "Search\u2026",
    "Buscar cama, paciente o texto editado": "Search bed, patient or edited text",
    "Generar": "Generate",
    "Word": "Word",
    "M\xE1s acciones": "More actions",
    "Regenerar todas": "Regenerate all",
    "Regenerar": "Regenerate",
    "Nota": "Note",
    "Copiar la entrega como texto": "Copy the handoff as text",
    "Compartir la entrega por WhatsApp (con guiones)": "Share the handoff via WhatsApp (with dashes)",
    "Guardar la entrega como nota en la carpeta de evoluciones": "Save the handoff as a note in the evolutions folder",
    "Tama\xF1o de letra (px)": "Font size (px)",
    "Tama\xF1o de letra en p\xEDxeles": "Font size in pixels",
    "Actualizar camas": "Refresh beds",
    "Volver a generar con IA todas las camas, incluso las que ya est\xE1n al d\xEDa": "Regenerate all beds with AI, even those already up to date",
    "Generar con IA las filas faltantes o desactualizadas": "Generate missing or outdated rows with AI",
    "Exportar a Word (.docx est\xE1ndar): A4 horizontal, m\xE1rgenes estrechos, una hoja": "Export to Word (.docx standard): A4 landscape, narrow margins, one sheet",
    "Arrastr\xE1 para cambiar el ancho de la columna (doble toque: restablecer)": "Drag to resize the column (double tap: reset)",
    "Cambiar ancho de columna": "Resize column",
    "Cama": "Bed",
    "Datos de afiliaci\xF3n": "Affiliation data",
    "Diagn\xF3sticos": "Diagnoses",
    "Tratamiento": "Treatment",
    "Laboratorio": "Laboratory",
    "Achicar letra": "Decrease font size",
    "Agrandar letra": "Increase font size",
    "Planes": "Plans",
    "Editar nombre de la cama": "Edit bed name",
    "Nombre de la cama {name}": "Bed name {name}",
    "Abrir este paciente en Evoluci\xF3n AI: {name}": "Open this patient in Evoluci\xF3n AI: {name}",
    "Abrir {name} en Evoluci\xF3n AI": "Open {name} in Evoluci\xF3n AI",
    "Entrega copiada.": "Handoff copied.",
    "Entrega guardada: {path}": "Handoff saved: {path}",
    "Entrega generada: {ok}/{total} camas.": "Handoff generated: {ok}/{total} beds.",
    "Entrega generada: {ok}/{total}. Errores: {errors}": "Handoff generated: {ok}/{total}. Errors: {errors}",
    "Entrega generada con errores: {n}.": "Handoff generated with errors: {n}.",
    "Generando {name} ({index}/{total})\u2026": "Generating {name} ({index}/{total})\u2026",
    "Generando con IA\u2026": "Generating with AI\u2026",
    "La entrega ya est\xE1 al d\xEDa: us\xE1 \u201CRegenerar todas\u201D si quer\xE9s forzarla.": "The handoff is up to date: use \u201CRegenerate all\u201D to force it.",
    "No hay camas con datos para generar.": "No beds with data to generate.",
    "Esa cama no tiene datos para regenerar.": "That bed has no data to regenerate.",
    "No hay camas todav\xEDa. Agreg\xE1 camas en Evoluci\xF3n AI.": "No beds yet. Add beds in Evoluci\xF3n AI.",
    "No se pudo copiar. Seleccion\xE1 el texto y copialo a mano.": "Could not copy. Select the text and copy it manually.",
    "No se pudo exportar a Word: {message}": "Could not export to Word: {message}",
    "No se pudo guardar la nota: {message}": "Could not save the note: {message}",
    "Word guardado: {path}": "Word saved: {path}",
    "Word (.docx) guardado (A4 horizontal, 1 hoja): {path}{hint}": "Word (.docx) saved (A4 landscape, 1 sheet): {path}{hint}",
    " \u2014 abrilo o compartilo desde la carpeta Evoluciones": " \u2014 open or share it from the Evoluciones folder",
    "AL D\xCDA": "UP TO DATE",
    "A GENERAR": "TO GENERATE",
    "DESACTUALIZADA": "OUTDATED",
    "DESACTUALIZADAS": "OUTDATED",
    "camas": "beds",
    "CAMA": "BED",
    "CAMAS": "BEDS",
    "Guardada": "Saved",
    "Guardar nota": "Save note",
    "Nota guardada: {path}": "Note saved: {path}",
    "Procesando {bed} ({i}/{total})\u2026": "Processing {bed} ({i}/{total})\u2026",
    "Procesadas {done} de {total} camas.": "Processed {done} of {total} beds.",
    "Con error: {errors}": "With error: {errors}",
    "Se acort\xF3: {list}.": "Shortened: {list}.",
    'Sigue excediendo el l\xEDmite: {list}. Prob\xE1 "Acortar" o edit\xE1 a mano.': 'Still over the limit: {list}. Try "Shorten" or edit manually.',
    "Quedan datos sin respaldo en el texto (revisalos antes de copiar): {shown}": "There is data not found in the source text (review before copying): {shown}",
    " (y {n} m\xE1s)": " (and {n} more)",
    "{shown}{more} \xBFQuer\xE9s {action} igual?": "{shown}{more} Do you want to {action} anyway?",
    "Se borra {label} con su borrador, columnas y fotos. Esta acci\xF3n no se puede deshacer.": "{label} will be deleted with its draft, columns and photos. This cannot be undone.",
    "Cama borrada: {name}": "Bed deleted: {name}",
    "Se borran el texto, el paciente, las columnas y las fotos de {label}.": "Text, patient, columns and photos will be cleared for {label}.",
    "Cama limpia: {name}.": "Bed cleared: {name}.",
    "Esta cama usa la plantilla global: {name}": "This bed uses the global template: {name}",
    "Plantilla de {bed}: {template}": "Template for {bed}: {template}",
    "M\xE1ximo {max} im\xE1genes por procesamiento.": "At most {max} images per run.",
    "No se pudo leer {name}: {error}": "Could not read {name}: {error}",
    "Procesando con {model} (texto + {n} imagen(es))\u2026": "Processing with {model} (text + {n} image(s))\u2026",
    "Procesando con {model}\u2026": "Processing with {model}\u2026",
    "{bed}: se quit\xF3 {n} dato(s) sin respaldo": "{bed}: removed {n} unsupported item(s)",
    "{bed}: {error}": "{bed}: {error}",
    "{count} {unit} \xB7 sin l\xEDmite": "{count} {unit} \xB7 no limit",
    "{count} / {limit} {unit} \xB7 SOBRAN {over}": "{count} / {limit} {unit} \xB7 {over} OVER",
    "{count} / {limit} {unit} \xB7 FALTAN {remaining}": "{count} / {limit} {unit} \xB7 {remaining} LEFT",
    "\u2248 {tokens} tokens de entrada (estimado){ctx}{warn}": "\u2248 {tokens} input tokens (estimated){ctx}{warn}",
    "Generando": "Generating",
    "Plantillas": "Templates",
    "Plantilla": "Template",
    "Plantilla guardada": "Template saved",
    "Error": "Error",
    "Listo": "Done",
    "Eliminar": "Delete",
    "Detener": "Stop",
    "Fotos": "Photos",
    "Fotos \xB7 {n}": "Photos \xB7 {n}",
    "Cargar desde Google Fotos o galer\xEDa": "Load from Google Photos or gallery",
    "Cargar im\xE1genes directo desde Google Fotos o la galer\xEDa": "Load images directly from Google Photos or the gallery",
    "Foto del estudio": "Study photo",
    "Adjuntar fotos": "Attach photos",
    "Adjuntar fotos \xB7 {n}": "Attach photos \xB7 {n}",
    "Notas": "Notes",
    "p. ej.": "e.g.",
    "1) Eleg\xED proveedor, peg\xE1 tu API key y toc\xE1 \xABProbar conexi\xF3n\xBB. 2) En el panel, \xABCargar ejemplo\xBB agrega una cama con datos ficticios. 3) Toc\xE1 Procesar y revis\xE1 DX, EVO y PLAN. 4) \xABEntrega de guardia\xBB arma la tabla y exporta Word (.docx). Las API keys se guardan en SecretStorage de Obsidian, no en data.json.": "1) Choose a provider, paste your API key and click \xABTest connection\xBB. 2) In the panel, \xABLoad example\xBB adds a bed with fictional data. 3) Tap Process and review DX, EVO and PLAN. 4) \xABWard handoff\xBB builds the table and exports Word (.docx). API keys are stored in Obsidian SecretStorage, not data.json.",
    "Endpoint compatible con OpenAI. Debe usar https:// (solo localhost/LAN y Ollama pueden usar http://). Por defecto Google Gemini (necesita clave de Google AI Studio). Otros: OpenAI https://api.openai.com/v1 \xB7 OpenRouter https://openrouter.ai/api/v1 \xB7 Ollama local http://localhost:11434/v1 \xB7 Ollama en tu Mac desde el Pixel http://IP-DE-TU-MAC:11434/v1": "OpenAI-compatible endpoint. Must use https:// (only localhost/LAN and Ollama may use http://). Default is Google Gemini (needs a Google AI Studio key). Others: OpenAI https://api.openai.com/v1 \xB7 OpenRouter https://openrouter.ai/api/v1 \xB7 local Ollama http://localhost:11434/v1 \xB7 Ollama on your Mac from the phone http://YOUR-MAC-IP:11434/v1",
    "1) Instal\xE1 Ollama y baj\xE1 el modelo: ollama pull medgemma2:e4b (4B, ~7 GB, corre con 8\u201312 GB de RAM) o ollama pull medgemma2:26b (MoE, ~18 GB, pide 24 GB+ de RAM). ": "1) Install Ollama and pull a model: ollama pull medgemma2:e4b (4B, ~7 GB, runs on 8\u201312 GB RAM) or ollama pull medgemma2:26b (MoE, ~18 GB, needs 24 GB+ RAM). ",
    "2) Us\xE1 \xABActualizar modelos\xBB y eleg\xED el que quieras; \xABProbar conexi\xF3n\xBB verifica que responda. ": "2) Use \xABRefresh models\xBB and pick one; \xABTest connection\xBB checks that it responds. ",
    "3) Sub\xED el contexto en la app de Ollama (Settings \u2192 Context length, 16K o m\xE1s) o arranc\xE1 con OLLAMA_CONTEXT_LENGTH=16384 ollama serve: por defecto usa 4K y puede cortar notas largas. ": "3) Raise the context in the Ollama app (Settings \u2192 Context length, 16K or more) or start with OLLAMA_CONTEXT_LENGTH=16384 ollama serve: the default is 4K and may truncate long notes. ",
    "4) Para usarlo desde el Pixel en la misma Wi-Fi: arranc\xE1 Ollama con OLLAMA_HOST=0.0.0.0 ollama serve y pon\xE9 en la URL base http://IP-DE-TU-MAC:11434/v1 (sin API key). ": "4) To use it from the phone on the same Wi\u2011Fi: start Ollama with OLLAMA_HOST=0.0.0.0 ollama serve and set the base URL to http://YOUR-MAC-IP:11434/v1 (no API key). ",
    "El modelo corre en tu equipo: los datos no salen de tu red, pero la velocidad y la calidad dependen de la RAM y del modelo elegido.": "The model runs on your computer: data does not leave your network, but speed and quality depend on your RAM and chosen model.",
    "Modelo: {model}": "Model: {model}",
    "Contexto: {tokens} tokens": "Context: {tokens} tokens",
    "Salida m\xE1xima: {tokens} tokens": "Max output: {tokens} tokens",
    "Visi\xF3n: s\xED (lee fotos)": "Vision: yes (reads photos)",
    "Visi\xF3n: no verificada": "Vision: not verified",
    "Modelo": "Model",
    "Modelo (editable)": "Model (editable)",
    "Para leer fotos de estudios tiene que ser un modelo con visi\xF3n (p. ej. gemini-2.5-flash, gpt-4o, medgemma2:e4b o medgemma2:26b en Ollama). En Ollama us\xE1 el nombre exacto que muestra ollama list.": "To read study photos the model needs vision (e.g. gemini-2.5-flash, gpt-4o, medgemma2:e4b or medgemma2:26b in Ollama). In Ollama use the exact name shown by ollama list.",
    "Eleg\xED un modelo\u2026": "Choose a model\u2026",
    "Actualiz\xE1 la lista\u2026": "Refresh the list\u2026",
    "Consumo local de hoy: {requests} solicitud(es) \xB7 {prompt} entrada + {completion} salida = {total} tokens.": "Local usage today: {requests} request(s) \xB7 {prompt} input + {completion} output = {total} tokens.",
    "Consumo local de hoy: sin solicitudes registradas todav\xEDa.": "Local usage today: no requests recorded yet.",
    "Presupuesto diario: {budget} tokens \xB7 restante estimado: {remaining}.": "Daily budget: {budget} tokens \xB7 estimated remaining: {remaining}.",
    "{remaining}{limit} tokens restantes": "{remaining}{limit} tokens remaining",
    "{remaining} requests restantes": "{remaining} requests remaining",
    "\xDAltimo request ({at}): {parts}.": "Last request ({at}): {parts}.",
    "hoy": "today",
    "OpenRouter informa saldo y cr\xE9dito: us\xE1 \xABConsultar saldo\xBB.": "OpenRouter reports balance and credit: use \xABCheck balance\xBB.",
    "Google Gemini no expone la cuota restante por API: se muestra el consumo local y tu presupuesto diario (tambi\xE9n podes configurar RPD/TPM en tu plan de AI Studio).": "Google Gemini does not expose remaining quota by API: local usage and your daily budget are shown (you can also configure RPM/TPM in your AI Studio plan).",
    "Modelo local: sin costo ni cuota de tokens; el \xFAnico l\xEDmite es la ventana de contexto del modelo ({context}) y la memoria de tu equipo.": "Local model: no token cost or quota; the only limit is the model context window ({context}) and your computer's memory.",
    "desconocida: actualiz\xE1 la lista de modelos": "unknown: refresh the model list",
    "Si el proveedor env\xEDa cabeceras x-ratelimit-* en sus respuestas, el contador de arriba se completa solo.": "If the provider sends x-ratelimit-* headers in its responses, the counter above fills in automatically.",
    "Sin datos de saldo.": "No balance data.",
    "Tope estimado por d\xEDa para tu control (0 = sin tope). El plugin cuenta los tokens que el proveedor informa en cada respuesta.": "Estimated daily cap for your own control (0 = no cap). The plugin counts tokens reported by the provider in each response.",
    "Conexi\xF3n OK: {reply}": "Connection OK: {reply}",
    "(respuesta vac\xEDa)": "(empty response)",
    "incluida en el plugin": "built into the plugin",
    "nota del vault: {path}": "vault note: {path}",
    " \xB7 omite sistemas sin datos": " \xB7 omits systems without data",
    " \xB7 muestra SIN DATOS REGISTRADOS": " \xB7 shows SIN DATOS REGISTRADOS",
    " \xB7 MAY\xDASCULAS": " \xB7 UPPERCASE",
    "El orden de las l\xEDneas es el orden en que salen en la Evoluci\xF3n. Ej.: HEMODIN\xC1MICO: Estable o inestable; vasoactivos...": "Line order is the order shown in Evolution. E.g. HEMODIN\xC1MICO: Stable or unstable; vasoactive drugs...",
    "(vault)": " (vault)",
    "Personalizada": "Custom",
    "Cada columna tiene su t\xEDtulo, la instrucci\xF3n que recibe la IA y su l\xEDmite m\xE1ximo de extensi\xF3n. L\xEDmite 0 = sin l\xEDmite. El contador del panel usa la unidad elegida.": "Each column has a title, the instruction sent to the AI, and a maximum length. Limit 0 = no limit. The panel counter uses the selected unit.",
    "Qu\xE9 debe contener esta columna y con qu\xE9 formato.": "What this column should contain and in what format.",
    "0 = sin l\xEDmite.": "0 = no limit.",
    "Opciones": "Options",
    "Si una columna supera su l\xEDmite, el plugin hace una pasada extra de IA para acortarla, conservando diagn\xF3sticos, fechas, valores alterados, dosis y plan.": "If a column exceeds its limit, the plugin runs one extra AI pass to shorten it while keeping diagnoses, dates, abnormal values, doses and plan.",
    "En la Evoluci\xF3n, cada sistema (neurol\xF3gico, hemodin\xE1mico, etc.) empieza directamente con los cambios respecto de las notas previas, si los hay; si no, con SIN CAMBIOS. Sin l\xEDnea general de cambios.": "In Evolution, each system (neurological, hemodynamic, etc.) starts directly with changes from previous notes, if any; otherwise SIN CAMBIOS. No general changes line.",
    "Caracteres": "Characters",
    "Palabras": "Words",
    "sistemas": "systems",
    "Backup guardado: {path}": "Backup saved: {path}",
    "No se pudo exportar: {error}": "Could not export: {error}",
    "Importadas {count} camas. Se reemplazaron las camas actuales.": "Imported {count} beds. Current beds were replaced.",
    "No se pudo importar: {error}": "Could not import: {error}",
    'L\xEDmite de "{title}"': 'Limit for "{title}"',
    "ENTREGA DE GUARDIA": "WARD HANDOFF",
    "Girar la hoja para verla horizontal": "Rotate the sheet to landscape",
    "Ver la hoja a pantalla completa (en horizontal)": "View the sheet fullscreen (landscape)",
    "Actualizar: volver a leer las camas": "Refresh: re-read beds",
    "HOY {date}": "TODAY {date}",
    "{n} CAMA": "{n} BED",
    "{n} CAMAS": "{n} BEDS",
    "{n} A GENERAR": "{n} TO GENERATE",
    "{n} DESACTUALIZADA": "{n} OUTDATED",
    "{n} DESACTUALIZADAS": "{n} OUTDATED",
    "Ir \u2192": "Open \u2192",
    "{title} de {bed}": "{title} for {bed}",
    "{name}: {error}": "{name}: {error}",
    "Entrega generada: {ok} cama(s).": "Handoff generated: {ok} bed(s).",
    "Fecha del estudio: {date}": "Study date: {date}",
    " \xB7 {pct} % de {ctx}": " \xB7 {pct} % of {ctx}",
    "este modelo no lee fotos": "this model does not read photos",
    "Usar la global ({name})": "Use global ({name})",
    "Administrar plantillas\u2026": "Manage templates\u2026",
    "Modo avanzado (activo)": "Advanced mode (on)",
    "Modo avanzado": "Advanced mode",
    "Modo avanzado activado.": "Advanced mode enabled.",
    "Modo enfocado activado.": "Focus mode enabled.",
    "Preparando foto {i}/{total}\u2026": "Preparing photo {i}/{total}\u2026",
    "imagen": "image",
    "Sigue excediendo el l\xEDmite: {list}. Prob\xE1 \xABAcortar\xBB o edit\xE1 a mano.": "Still over the limit: {list}. Try \xABShorten\xBB or edit manually.",
    " y {n} m\xE1s": " and {n} more",
    "Guardianes quitaron datos sin respaldo: {shown}{more}.": "Guardians removed data not found in the source: {shown}{more}.",
    "{bed}: {n} dato(s) sin respaldo para revisar": "{bed}: {n} unsupported item(s) to review",
    "Guardianes: {notes}.": "Guardians: {notes}.",
    "Acortando {title}\u2026": "Shortening {title}\u2026",
    "{title} copiado.": "{title} copied.",
    "Fotos \xB7 {count}": "Photos \xB7 {count}",
    "Adjuntar fotos de estudios": "Attach study photos",
    "Todas las camas": "All beds",
    "Abrir la entrega de guardia (resumen de todas las camas)": "Open ward handoff (summary of all beds)",
    "Quitar imagen": "Remove image",
    "compartir": "share",
    "enviar": "send",
    "copiar": "copy",
    "Texto plano copiado.": "Plain text copied.",
    "SIN OBSERVACIONES": "NO ISSUES",
    "Guardianes:": "Guardians:",
    "\xBFQuer\xE9s {action} igual?": "Do you want to {action} anyway?",
    "Falta(n) en EVOLUCI\xD3N: {missing}.": "Missing in EVOLUTION: {missing}.",
    "Sistemas sin datos: {list}.": "Systems without data: {list}.",
    "Diagn\xF3stico sin \xEDtem en el PLAN: {label}.": "Diagnosis without a matching PLAN item: {label}.",
    "DIAGN\xD3STICO vac\xEDo o sin diagn\xF3sticos registrados.": "DIAGNOSIS is empty or has no recorded diagnoses.",
    "PLAN vac\xEDo o sin indicaciones registradas.": "PLAN is empty or has no recorded orders.",
    "Hay {n} estudio(s) con FECHA NO LEGIBLE: revisalos antes de enviar.": "There are {n} study(ies) with FECHA NO LEGIBLE: review before sending.",
    "Hay {n} \xEDtem(s) marcados PENDIENTE: verific\xE1 si siguen pendientes y su fecha.": "There are {n} item(s) marked PENDIENTE: check whether they are still pending and their date.",
    "La respuesta de la IA no es un JSON v\xE1lido.": "The AI response is not valid JSON.",
    "La respuesta de la IA no trajo la(s) columna(s): {missing}.": "The AI response did not include the column(s): {missing}.",
    'La respuesta de la IA no trajo la columna "{key}".': 'The AI response did not include the "{key}" column.',
    "Diagn\xF3stico sin respaldo en el texto: {token}.": "Diagnosis not supported by the source text: {token}.",
    "F\xE1rmaco sin respaldo en el texto ({title}): {token}.": "Drug not supported by the source text ({title}): {token}.",
    "Fecha sin respaldo en el texto ({title}): {token}.": "Date not supported by the source text ({title}): {token}.",
    "Dato num\xE9rico sin respaldo en el texto ({title}): {token}.": "Numeric data not supported by the source text ({title}): {token}.",
    "Diagn\xF3stico sin respaldo: {dx}": "Diagnosis not supported: {dx}",
    "\xCDtem de plan sin respaldo: {item}": "Plan item not supported: {item}",
    "Estudio sin respaldo: {study}": "Study not supported: {study}",
    "Estudios reubicados en su sistema": "Studies moved to their system",
    "Falta la URL base del proveedor en Ajustes.": "Missing provider base URL in Settings.",
    "La URL base del proveedor no es v\xE1lida (debe empezar con https://).": "The provider base URL is not valid (it must start with https://).",
    "La URL base debe usar https:// para proteger los datos cl\xEDnicos. Solo localhost, Ollama local o direcciones de tu red (LAN) pueden usar http://.": "The base URL must use https:// to protect clinical data. Only localhost, local Ollama, or your LAN addresses may use http://.",
    "Falta el nombre del modelo en Ajustes.": "Missing model name in Settings.",
    "Falta la API key. And\xE1 a Ajustes \u2192 Evoluci\xF3n AI \u2192 API key, pegala y prob\xE1 de nuevo.": "Missing API key. Go to Settings \u2192 Evoluci\xF3n AI \u2192 API key, paste it and try again.",
    "Falta la API key de Google AI Studio en Ajustes.": "Missing Google AI Studio API key in Settings.",
    "Falta la API key de OpenRouter en Ajustes.": "Missing OpenRouter API key in Settings.",
    "El proveedor devolvi\xF3 una respuesta que no es JSON.": "The provider returned a response that is not JSON.",
    "El modelo no devolvi\xF3 texto.": "The model returned no text.",
    "El modelo local tard\xF3 m\xE1s de {n} s en responder. Puede estar cargando en memoria o sin contexto suficiente; prob\xE1 de nuevo o us\xE1 un modelo m\xE1s chico.": "The local model took more than {n} s to respond. It may be loading into memory or lack enough context; try again or use a smaller model.",
    "El proveedor tard\xF3 m\xE1s de {n} s en responder. Revis\xE1 la conexi\xF3n y reintent\xE1.": "The provider took more than {n} s to respond. Check your connection and try again.",
    "No se pudo conectar con el proveedor ({error}). Revis\xE1 la conexi\xF3n y la URL base.": "Could not connect to the provider ({error}). Check your connection and base URL.",
    "El proveedor tard\xF3 m\xE1s de {n} s en listar modelos.": "The provider took more than {n} s to list models.",
    "No se pudo conectar con el proveedor ({error}).": "Could not connect to the provider ({error}).",
    "Error del proveedor ({status}): {detail}{hint}": "Provider error ({status}): {detail}{hint}",
    "No se pudieron listar los modelos ({status}): {detail}{hint}": "Could not list models ({status}): {detail}{hint}",
    "No se pudo consultar la cuota ({status}): {detail}{hint}": "Could not check quota ({status}): {detail}{hint}",
    "Revis\xE1 la API key en Ajustes.": "Check the API key in Settings.",
    "Revis\xE1 la URL base en Ajustes.": "Check the base URL in Settings.",
    "El modelo no existe o no est\xE1 disponible para esta clave.": "The model does not exist or is not available for this key.",
    "Cuota o saldo agotado. Revis\xE1 tu plan o cr\xE9dito.": "Quota or balance exhausted. Check your plan or credit.",
    "El proveedor est\xE1 saturado o ca\xEDdo. Prob\xE1 de nuevo en unos minutos.": "The provider is overloaded or down. Try again in a few minutes.",
    "El archivo no es un JSON v\xE1lido.": "The file is not valid JSON.",
    "El archivo no tiene el formato de backup de Evoluci\xF3n AI.": "The file is not in Evoluci\xF3n AI backup format.",
    "El archivo no es un backup de Evoluci\xF3n AI.": "The file is not an Evoluci\xF3n AI backup.",
    "El backup no contiene camas.": "The backup contains no beds.",
    "El almacenamiento local (IndexedDB) no est\xE1 disponible en este dispositivo.": "Local storage (IndexedDB) is not available on this device.",
    "El archivo no es una imagen.": "The file is not an image.",
    "La respuesta de la IA para la entrega no es un JSON v\xE1lido.": "The AI response for the handoff is not valid JSON.",
    "La respuesta de la IA para la entrega no tiene el formato esperado.": "The AI response for the handoff does not have the expected format.",
    " Revis\xE1 la API key en Ajustes.": " Check the API key in Settings.",
    " Revis\xE1 la URL base y el nombre del modelo en Ajustes.": " Check the base URL and model name in Settings.",
    " L\xEDmite de uso o cuota agotada; prob\xE1 m\xE1s tarde o revis\xE1 tu plan.": " Rate limit or quota exhausted; try later or check your plan.",
    'La respuesta de la IA no trajo la columna "{key}"': 'The AI response did not include the "{key}" column.',
    "{tokens} tokens": "{tokens} tokens",
    "Idioma cambiado. Volv\xE9 a abrir las vistas de Evoluci\xF3n AI para aplicar el idioma.": "Language changed. Reopen the Evoluci\xF3n AI views to apply it.",
    "Saldo restante: US$ {remaining}{limit}.": "Remaining balance: US$ {remaining}{limit}.",
    " de US$ {limit}": " of US$ {limit}",
    "Sin l\xEDmite de cr\xE9dito configurado en OpenRouter.": "No credit limit configured in OpenRouter.",
    "OpenRouter no inform\xF3 el saldo restante.": "OpenRouter did not report the remaining balance.",
    " Usado: US$ {used}.": " Used: US$ {used}.",
    "No se pudo decodificar la imagen.": "Could not decode the image.",
    "Ollama local": "Local Ollama",
    "Personalizado": "Custom",
    "\u2190 Volver": "\u2190 Back",
    "Buscar": "Search",
    "Ajustes": "Settings",
    "Exportar a Word": "Export to Word",
    "Vista previa del documento Word": "Word document preview",
    "En el plugin real abre la galer\xEDa / archivos (no la c\xE1mara)": "In the real plugin this opens the gallery / file picker (not the camera)",
    "L\xEDmites de texto por columna": "Text limits per column",
    "Copiar HTML": "Copy HTML",
    "Abrir en pesta\xF1a": "Open in tab",
    "Descargar .docx": "Download .docx",
    "Word est\xE1ndar (.docx) \xB7 A4 horizontal \xB7 m\xE1rgenes 8 mm \xB7 1 hoja \xB7 26-12-30 Entrega de guardia.docx": "Standard Word (.docx) \xB7 A4 landscape \xB7 8 mm margins \xB7 1 sheet \xB7 26-12-30 Entrega de guardia.docx",
    "Vista previa aproximada. El .docx es un archivo Word est\xE1ndar (OOXML) que abre en Word, LibreOffice, Google Docs, Pages o WPS. Si tu entorno bloquea la descarga, us\xE1 \u201CAbrir en pesta\xF1a\u201D o \u201CCopiar HTML\u201D.": "Approximate preview. The .docx is a standard Word (OOXML) file that opens in Word, LibreOffice, Google Docs, Pages or WPS. If your environment blocks the download, use \u201COpen in tab\u201D or \u201CCopy HTML\u201D.",
    "Pod\xE9s editar ac\xE1: se sincroniza con las columnas \xB7 Esc para cerrar": "You can edit here: syncs with the columns \xB7 Esc to close",
    "Todas las camas con evoluci\xF3n procesada, una debajo de la otra. Copi\xE1 todo, compart\xED o mand\xE1 por WhatsApp: las notas ya se guardan solas en Evoluciones/.": "All beds with a processed evolution, one below the other. Copy all, share or send via WhatsApp: notes are saved automatically in Evoluciones/.",
    "0 = sin l\xEDmite. Se aplica al instante; si una columna queda por encima, us\xE1 Acortar. En el plugin real, estos valores equivalen a los de Ajustes.": "0 = no limit. Applies instantly; if a column is over the limit, use Shorten. In the real plugin these values match Settings.",
    "L\xEDmite de Diagn\xF3stico": "Diagnosis limit",
    "Unidad del l\xEDmite de Diagn\xF3stico": "Diagnosis limit unit",
    "L\xEDmite de Evoluci\xF3n": "Evolution limit",
    "Unidad del l\xEDmite de Evoluci\xF3n": "Evolution limit unit",
    "L\xEDmite de Plan": "Plan limit",
    "Unidad del l\xEDmite de Plan": "Plan limit unit",
    "Mockup interactivo m\xF3vil-first": "Mobile-first interactive mockup",
    "Mockup interactivo m\xF3vil-first \xB7 En m\xF3vil: bloque superior fijo": "Mobile-first interactive mockup \xB7 On mobile: fixed top block",
    "Camas + Datos \xB7 DX \xB7 EVO \xB7 PLAN \xB7 Enviar": "Beds + Data \xB7 DX \xB7 EVO \xB7 PLAN \xB7 Send",
    ", men\xFA": ", menu",
    "), y men\xFAs": "), and menus",
    ". Agreg\xE1": ". Add",
    "a la URL para simular el men\xFA nativo de compartir.": "to the URL to simulate the native share sheet.",
    "Volver a Evoluci\xF3n AI": "Back to Evoluci\xF3n AI",
    "Adjuntar fotos \xB7 {count}": "Attach photos \xB7 {count}",
    "Mover a la izquierda": "Move left",
    "Mover a la derecha": "Move right",
    "Mostrar controles": "Show controls",
    "PEGAR TODAS LAS EVOLUCIONES": "PASTE ALL PROGRESS NOTES",
    "EVOLUCIONES PREVIAS": "PREVIOUS EVOLUTIONS",
    "Copi\xE1 y peg\xE1 ac\xE1 los datos de las evoluciones previas o carg\xE1 los datos de las evoluciones previas.": "Copy and paste the previous evolution data here, or load the previous evolution data.",
    "Datos de ejemplo cargados.": "Example data loaded.",
    "Cargar un caso de ejemplo con datos ficticios": "Load a sample case with fictional data",
    "Progreso": "Progress",
    "Enviar datos cl\xEDnicos a un proveedor remoto": "Send clinical data to a remote provider",
    "Vas a enviar el texto cl\xEDnico y las im\xE1genes a {host}.": "You are about to send clinical text and images to {host}.",
    "Puede incluir datos identificables del paciente. Verific\xE1 que tu instituci\xF3n lo permite y revis\xE1 la pol\xEDtica de privacidad del proveedor. Para que los datos no salgan de tu equipo, eleg\xED Ollama local en Ajustes.": "It may include identifiable patient data. Verify your institution allows it and review the provider's privacy policy. To keep data on your device, choose local Ollama in Settings.",
    "Entendido, enviar": "Understood, send",
    "Modo de privacidad": "Privacy mode",
    "Eleg\xED c\xF3mo quer\xE9s procesar: en la nube (Google Gemini, OpenAI, OpenRouter) o local con Ollama. En modo local el texto y las fotos no salen de tu equipo o red.": "Choose how to process: cloud (Google Gemini, OpenAI, OpenRouter) or local with Ollama. In local mode text and photos never leave your computer or network.",
    "Usar nube": "Use cloud",
    "Usar Ollama local": "Use local Ollama",
    "Modo nube (Google Gemini) seleccionado. Peg\xE1 tu API key y prob\xE1 la conexi\xF3n.": "Cloud mode (Google Gemini) selected. Paste your API key and test the connection.",
    "Modo local (Ollama) seleccionado. Arranc\xE1 Ollama y prob\xE1 la conexi\xF3n; los datos quedan en tu red.": "Local mode (Ollama) selected. Start Ollama and test the connection; data stays on your network.",
    "Pegar": "Paste",
    "Guardado \u2713": "Saved \u2713",
    "Guardando\u2026": "Saving\u2026",
    "Precio de entrada (US$ por 1M tokens)": "Input price (USD per 1M tokens)",
    "Precio de salida (US$ por 1M tokens)": "Output price (USD per 1M tokens)",
    "Opcional: sobrescribe el precio estimado para el modelo actual.": "Optional: overrides the estimated price for the current model.",
    "Costo est. {cost}": "Est. cost {cost}",
    "Aviso: este pedido superar\xEDa el presupuesto diario de tokens ({used} usados + ~{approx} de este pedido > {budget}).": "Warning: this request would exceed the daily token budget ({used} used + ~{approx} for this request > {budget}).",
    "{shown} \xBFQuer\xE9s {action} igual?": "{shown} Do you want to {action} anyway?",
    "Abrir gu\xEDa de 3 pasos": "Open 3-step guide",
    "1. Proveedor y conexi\xF3n": "1. Provider and connection",
    "Eleg\xED en Ajustes el proveedor (nube u Ollama local), peg\xE1 tu API key y prob\xE1 la conexi\xF3n.": "Choose the provider in Settings (cloud or local Ollama), paste your API key and test the connection.",
    "2. Carg\xE1 un caso de ejemplo": "2. Load a sample case",
    "Agrega un paciente ficticio para probar el panel sin datos reales.": "Add a fictional patient to try the panel without real data.",
    "3. Proces\xE1 tu primera nota": "3. Process your first note",
    "Volv\xE9 al panel, toc\xE1 Procesar y revis\xE1 DX, EVO y PLAN antes de copiar.": "Go back to the panel, tap Process and review DX, EVO and PLAN before copying.",
    "Generado por IA": "AI generated",
    "Nuevo d\xEDa (base)": "New day (base)",
    "Restaurado": "Restored",
    "Cambio manual": "Manual change",
    "Historial": "History",
    "Historial de versiones": "Version history",
    "Todav\xEDa no hay versiones.": "No versions yet.",
    "Versi\xF3n restaurada.": "Version restored.",
    "No hay versiones para deshacer.": "Nothing to undo.",
    "Modo revisi\xF3n": "Review mode",
    "Dato sin respaldo en el texto": "Data not supported by the source text",
    "Deshacer": "Undo",
    "Rehacer": "Redo",
    "Ir al panel": "Go to panel",
    "Conexi\xF3n OK (simulada).": "Connection OK (simulated).",
    "Conexi\xF3n OK.": "Connection OK.",
    "Ejemplo cargado.": "Example loaded.",
    "Panel abierto.": "Panel open.",
    "{done} de 3 pasos completados": "{done} of 3 steps completed",
    "costo est. \u2248 {cost}": "est. cost \u2248 {cost}",
    "La IA devolvi\xF3 una entrega vac\xEDa; se muestran los datos locales. Prob\xE1 de nuevo o revis\xE1 el modelo.": "The AI returned an empty handoff; local data is shown instead. Try again or check the model.",
    "Evoluci\xF3n desactualizada por cambios en recorrida o pendientes. No se envi\xF3 nada a la IA.": "Evolution is outdated after changes to the ward-round notes or pending items. Nothing was sent to the AI.",
    "Actualizar con IA": "Update with AI",
    "Enviar a la IA la recorrida, los pendientes hechos y los datos para actualizar la evoluci\xF3n": "Send the ward-round notes, done pending items and data to the AI to update the evolution",
    "Incluir en EVO \u2713": "Include in EVO \u2713",
    "Oculto en EVO": "Hidden from EVO",
    "Incluir u ocultar la recorrida en la evoluci\xF3n": "Show or hide the ward-round notes in the evolution",
    "Incluir u ocultar los pendientes hechos en la evoluci\xF3n y en la entrega": "Show or hide done pending items in the evolution and handoff",
    "PENDIENTES REALIZADOS": "COMPLETED PENDING ITEMS",
    "Carga de datos: pegar notas y fotos": "Data entry: paste notes and photos",
    "Pegar del portapapeles": "Paste from clipboard",
    "Copiar evoluciones previas": "Copy previous evolutions",
    "Copiado \u2713": "Copied \u2713",
    "No hay datos para copiar.": "There is nothing to copy.",
    "Pegado \u2713": "Pasted \u2713",
    "Recorrida": "Ward round",
    "RECORRIDA": "WARD ROUND",
    "Pendientes": "Pending",
    "Decisiones de la recorrida m\xE9dica para esta cama.": "Decisions from the medical ward round for this bed.",
    "Anot\xE1 lo que se decide en la recorrida: nuevos medicamentos, interconsultas, estudios solicitados\u2026": "Write down what is decided on the round: new medications, consultations, requested tests\u2026",
    "Recorrida m\xE9dica": "Ward round notes",
    "Agreg\xE1 pendientes y marc\xE1 cada uno cuando est\xE9 hecho.": "Add pending items and check each one off when done.",
    "Nuevo pendiente: ej. solicitar ecograf\xEDa\u2026": "New pending item: e.g. request ultrasound\u2026",
    "Nuevo pendiente": "New pending item",
    "Agregar": "Add",
    "Sin pendientes.": "No pending items.",
    "Quitar pendiente: {text}": "Remove pending item: {text}",
    "Marcar como hecho: {text}": "Mark as done: {text}",
    "Marcar como no hecho: {text}": "Mark as not done: {text}",
    "{done} de {total} hechos": "{done} of {total} done",
    "Pendiente agregado.": "Pending item added.",
    "Pendiente eliminado.": "Pending item removed.",
    "Escrib\xED un pendiente para agregarlo.": "Type a pending item to add it.",
    "Se guarda por cama autom\xE1ticamente.": "Saved per bed automatically."
  };
  function tf(template, vars) {
    var _a;
    const text = currentLanguage === "en" ? (_a = EN[template]) != null ? _a : template : template;
    return text.replace(/\{(\w+)\}/g, (match, key) => {
      const value = vars[key];
      return value === void 0 ? match : String(value);
    });
  }

  // src/core.ts
  var COLUMN_KEYS = ["diagnostico", "evolucion", "plan"];
  function normalizeColumn(text) {
    return text.replace(/\r\n?/g, "\n").trim().toUpperCase();
  }
  function stripAccents(value) {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  function shortPatientName(patient) {
    var _a;
    return ((_a = patient.split(/\s*(?:—|–|\|)\s*|\s+-\s+/)[0]) != null ? _a : "").trim();
  }
  function processingSignature(input, patient, images, extras = "") {
    const source = [
      input.trim(),
      patient.trim(),
      ...images.map((image) => `${image.id}@${image.date}`),
      extras.trim()
    ].join("");
    let h1 = 3735928559;
    let h2 = 1103547991;
    for (let i = 0; i < source.length; i++) {
      const ch = source.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
    h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
    const a = (h1 >>> 0).toString(16).padStart(8, "0");
    const b = (h2 >>> 0).toString(16).padStart(8, "0");
    return `${a}${b}-${source.length}`;
  }
  function buildEvoExtrasBlock(extras) {
    var _a, _b, _c, _d;
    if (!extras) return "";
    const blocks = [];
    const recorrida = extras.includeRecorrida === false ? "" : ((_a = extras.recorrida) != null ? _a : "").trim();
    if (recorrida) blocks.push(`${(_b = extras.recorridaLabel) != null ? _b : "RECORRIDA"}
${recorrida}`);
    const done = extras.includePendientes === false ? [] : ((_c = extras.pendientes) != null ? _c : []).filter((item) => {
      var _a2;
      return item && item.done && ((_a2 = item.text) != null ? _a2 : "").trim();
    }).map((item) => {
      var _a2;
      return `- ${((_a2 = item.text) != null ? _a2 : "").trim().replace(/^[-*•]\s+/, "")}`;
    });
    if (done.length) blocks.push(`${(_d = extras.pendientesLabel) != null ? _d : "PENDIENTES REALIZADOS"}
${done.join("\n")}`);
    return blocks.join("\n\n");
  }
  function appendEvoExtras(base, block) {
    const cleanBase = (base != null ? base : "").replace(/\s+$/, "");
    const cleanBlock = (block != null ? block : "").trim();
    if (!cleanBlock) return cleanBase;
    return cleanBase ? `${cleanBase}

${cleanBlock}` : cleanBlock;
  }

  // src/docx.ts
  var CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let value = i;
      for (let bit = 0; bit < 8; bit++) {
        value = value & 1 ? 3988292384 ^ value >>> 1 : value >>> 1;
      }
      table[i] = value >>> 0;
    }
    return table;
  })();

  // src/handoff.ts
  var SIN_DATOS = "SIN DATOS";
  var ACTION_RE = /\b(SOLICITAR|PENDIENTE|INTERCONSULTA|CONTROL(?:AR|ES)?|PASA|ALTA|VACUNA|REPETIR|CULTIVO|BIOPSIA|ESTUDIO|TAC|ECOGRAF\w*|ECO|RX|RADIOGRAF\w*|LABORATORIO|CONSULTA|DERIVAR|EVALUAR|INICIAR|AGREGAR|SUSPENDER|AJUSTAR|TITULAR|MONITOR\w*|OBSERVAR|RETIRO|CUIDADO|TOLERANCIA|COMPLETAR|DIETA|DEAMBULAR|CURACI[OÓ]N)\b/i;
  function concisePlanesFromPlan(plan, maxItems = 4) {
    const text = normalizeColumn(plan != null ? plan : "");
    if (!text) return SIN_DATOS;
    const items = [];
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let content = line.replace(/^[-*]\s*/, "").trim();
      const colon = content.indexOf(":");
      if (colon > 0) content = content.slice(colon + 1);
      for (const rawClause of content.split(/[;.]/)) {
        const clause = rawClause.trim().replace(/^[-*]\s*/, "").replace(/\s+/g, " ");
        if (!clause || !ACTION_RE.test(clause)) continue;
        const item = clause.toUpperCase();
        if (!items.includes(item)) items.push(item);
        if (items.length >= maxItems) break;
      }
      if (items.length >= maxItems) break;
    }
    return items.length ? items.map((item) => `- ${item}`).join("\n") : SIN_DATOS;
  }
  function ensureConciseHandoffPlanes(planes, opts = {}) {
    var _a, _b, _c;
    const maxItems = (_a = opts.maxItems) != null ? _a : 4;
    const maxChars = (_b = opts.maxChars) != null ? _b : 420;
    const clean = (planes != null ? planes : "").trim();
    if (!clean || clean === SIN_DATOS) return concisePlanesFromPlan(opts.plan, maxItems);
    const lines = clean.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return concisePlanesFromPlan(opts.plan, maxItems);
    const dxLines = normalizeColumn((_c = opts.diagnosticos) != null ? _c : "").split(/\r?\n/).map((line) => line.replace(/^[-*]\s*/, "").trim()).filter((line) => line.length >= 8);
    const repeatsDx = lines.some((line) => {
      const text = line.replace(/^[-*]\s*/, "").trim();
      return dxLines.some((dx) => {
        const prefix = dx.slice(0, Math.min(dx.length, 30));
        return prefix.length >= 8 && text.toUpperCase().startsWith(prefix.toUpperCase());
      });
    });
    const tooLongLine = lines.some((line) => line.replace(/^[-*]\s*/, "").length > 120);
    if (lines.length > maxItems || clean.length > maxChars || tooLongLine || repeatsDx) {
      return concisePlanesFromPlan(opts.plan, maxItems);
    }
    return lines.map((line) => /^[-*]\s+/.test(line) ? line : `- ${line}`).join("\n");
  }
  function buildDonePendingHandoffBlock(pendientes, label = "PENDIENTES REALIZADOS") {
    const done = (pendientes != null ? pendientes : []).filter((item) => {
      var _a;
      return item && item.done && ((_a = item.text) != null ? _a : "").trim();
    }).map((item) => {
      var _a;
      return `- ${normalizeColumn((_a = item.text) != null ? _a : "").replace(/^[-*•]\s+/, "")}`;
    });
    if (!done.length) return "";
    return `- ${label}
${done.join("\n")}`;
  }
  function joinHandoffPlanes(base, block) {
    const cleanBase = (base != null ? base : "").trimEnd();
    const cleanBlock = (block != null ? block : "").trim();
    const hasBase = Boolean(cleanBase) && cleanBase !== SIN_DATOS;
    if (!cleanBlock) return hasBase ? cleanBase : SIN_DATOS;
    return hasBase ? `${cleanBase}
${cleanBlock}` : cleanBlock;
  }
  function syncAfiliacionWithPatient(afiliacion, patient) {
    var _a, _b;
    const short = shortPatientName(patient != null ? patient : "").toUpperCase();
    if (!short) return afiliacion;
    const lines = (afiliacion != null ? afiliacion : "").split(/\r?\n/);
    if (!lines.length) return short;
    const first = lines[0].trim();
    if (!first || /^sin\s+datos$/i.test(first)) {
      lines[0] = short;
      return lines.join("\n");
    }
    const match = /^(.*?)(\s*\([^)]*\))?$/.exec(first);
    const currentName = ((_a = match == null ? void 0 : match[1]) != null ? _a : first).trim();
    if (currentName.toUpperCase() === short) return afiliacion;
    const suffix = (_b = match == null ? void 0 : match[2]) != null ? _b : "";
    lines[0] = `${short}${suffix}`;
    return lines.join("\n");
  }
  function syncPatientWithAfiliacion(patient, afiliacion) {
    var _a, _b, _c, _d;
    const first = (_b = (_a = (afiliacion != null ? afiliacion : "").split(/\r?\n/)[0]) == null ? void 0 : _a.trim()) != null ? _b : "";
    const name = first.replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (!name || /^sin\s+datos$/i.test(name)) return patient;
    if (shortPatientName(patient).toUpperCase() === name.toUpperCase()) return patient;
    const suffix = (_d = (_c = /\s*(?:—|–|\|)\s*.+$/.exec(patient)) == null ? void 0 : _c[0]) != null ? _d : "";
    return `${name}${suffix}`;
  }
  function stripPendingBlockFromPlanes(planes, block) {
    const value = (planes != null ? planes : "").trimEnd();
    const cleanBlock = (block != null ? block : "").trim();
    if (!cleanBlock) return value.trim();
    if (!value.endsWith(cleanBlock)) return value.trim();
    return value.slice(0, value.length - cleanBlock.length).trimEnd();
  }
  var DOCX_PAGE_WIDTH_TWIPS = 16838;
  var DOCX_MARGIN_TWIPS = 454;
  var DOCX_TABLE_WIDTH_TWIPS = DOCX_PAGE_WIDTH_TWIPS - DOCX_MARGIN_TWIPS * 2;

  // src/history.ts
  var MAX_HISTORY = 20;
  function randomSuffix() {
    return Math.random().toString(36).slice(2, 8);
  }
  function columnsEqual(a, b) {
    return COLUMN_KEYS.every((key) => {
      var _a, _b;
      return ((_a = a[key]) != null ? _a : "") === ((_b = b[key]) != null ? _b : "");
    });
  }
  function createHistoryVersion(columns, origin, at = Date.now()) {
    var _a, _b, _c;
    return {
      id: `v-${at.toString(36)}-${randomSuffix()}`,
      at,
      origin,
      columns: {
        diagnostico: (_a = columns.diagnostico) != null ? _a : "",
        evolucion: (_b = columns.evolucion) != null ? _b : "",
        plan: (_c = columns.plan) != null ? _c : ""
      }
    };
  }
  function pushHistory(history, columns, origin, max = MAX_HISTORY, at = Date.now()) {
    const list = Array.isArray(history) ? history.slice() : [];
    const last = list[list.length - 1];
    if (last && columnsEqual(last.columns, columns)) return list;
    list.push(createHistoryVersion(columns, origin, at));
    if (list.length > max) list.splice(0, list.length - max);
    return list;
  }
  function splitLines(text) {
    if (!text) return [];
    return text.replace(/\r\n?/g, "\n").split("\n");
  }
  function diffLines(prev, next) {
    const a = splitLines(prev);
    const b = splitLines(next);
    const n = a.length;
    const m = b.length;
    if (!n && !m) return [];
    const table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i2 = n - 1; i2 >= 0; i2--) {
      for (let j2 = m - 1; j2 >= 0; j2--) {
        table[i2][j2] = a[i2] === b[j2] ? table[i2 + 1][j2 + 1] + 1 : Math.max(table[i2 + 1][j2], table[i2][j2 + 1]);
      }
    }
    const out = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        out.push({ type: "same", text: a[i] });
        i++;
        j++;
      } else if (table[i + 1][j] >= table[i][j + 1]) {
        out.push({ type: "del", text: a[i] });
        i++;
      } else {
        out.push({ type: "add", text: b[j] });
        j++;
      }
    }
    while (i < n) out.push({ type: "del", text: a[i++] });
    while (j < m) out.push({ type: "add", text: b[j++] });
    return out;
  }
  function diffColumns(prev, next) {
    var _a, _b;
    const result = {};
    for (const key of COLUMN_KEYS) {
      result[key] = diffLines((_a = prev[key]) != null ? _a : "", (_b = next[key]) != null ? _b : "");
    }
    return result;
  }
  function hasChanges(diff) {
    return diff.some((line) => line.type !== "same");
  }

  // src/pricing.ts
  var MODEL_PRICES = {
    "gemini-2.5-flash": { input: 0.3, output: 2.5 },
    "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
    "gemini-2.5-pro": { input: 1.25, output: 10 },
    "gemini-2.0-flash": { input: 0.1, output: 0.4 },
    "gpt-4o": { input: 2.5, output: 10 },
    "gpt-4o-mini": { input: 0.15, output: 0.6 },
    "gpt-4.1": { input: 2, output: 8 },
    "gpt-4.1-mini": { input: 0.4, output: 1.6 },
    "gpt-4.1-nano": { input: 0.1, output: 0.4 },
    o3: { input: 2, output: 8 },
    "o4-mini": { input: 1.1, output: 4.4 }
  };
  var LOCAL_MODEL_PATTERN = /^(medgemma|meditron|llama|biomistral|marmoka|qwen|mistral|gemma)/i;
  function normalizeModelId(model) {
    return model.trim().replace(/^[a-z0-9_-]+\//i, "");
  }
  function priceForModel(model) {
    const id = normalizeModelId(model);
    if (!id) return null;
    if (MODEL_PRICES[id]) return MODEL_PRICES[id];
    const key = Object.keys(MODEL_PRICES).filter((name) => id.startsWith(name)).sort((a, b) => b.length - a.length)[0];
    if (key) return MODEL_PRICES[key];
    return null;
  }
  function isLocalModel(model, baseUrl = "") {
    if (/:11434(?:\/|$)/i.test(baseUrl) || /localhost|127\.0\.0\.1/i.test(baseUrl)) return true;
    return LOCAL_MODEL_PATTERN.test(normalizeModelId(model));
  }
  function estimateCostUsd(model, inputTokens, outputTokens, baseUrl = "", customPrices) {
    var _a;
    if (isLocalModel(model, baseUrl)) return 0;
    const normalized = normalizeModelId(model);
    const custom = (_a = customPrices == null ? void 0 : customPrices[model]) != null ? _a : customPrices == null ? void 0 : customPrices[normalized];
    const price = custom != null ? custom : priceForModel(model);
    if (!price) return null;
    const input = Math.max(0, inputTokens) * (price.input / 1e6);
    const output = Math.max(0, outputTokens) * (price.output / 1e6);
    return input + output;
  }
  function formatUsd(value) {
    if (value === 0) return "US$ 0.00";
    if (value < 1) return `US$ ${value.toFixed(4)}`;
    return `US$ ${value.toFixed(2)}`;
  }

  // src/templates.ts
  var DEFAULT_STUDY_RULES = [
    {
      system: "INFECCIOSO",
      pattern: "\\b(CULTIVO|UROCULTIVO|HEMOCULTIVO|PCR|PROCALCITONINA|SEROLOGIA|ANTIGENURIA|ANTIBIOGRAMA|HISOPADO|TEST RAPIDO)\\b"
    },
    {
      system: "HEMATOL\xD3GICO",
      pattern: "\\b(HEMOGRAMA|COAGULACION|TP|KPTT|INR|FERRITINA|HEMOGLOBINA|PLAQUETAS|LEUCOCITOS|HEMATOCRITO|FROTIS|RETICULOCITOS)\\b"
    },
    {
      system: "METAB\xD3LICO",
      pattern: "\\b(GLUCEMIA|GLICEMIA|HBA1C|HEMOGLOBINA GLICOSILADA|PERFIL LIPIDICO|COLESTEROL|LDL|HDL|TRIGLICERIDOS|TSH|T4|T3|TIROIDEA|TIROIDES)\\b"
    },
    {
      system: "RENAL",
      pattern: "\\b(CREATININA|UREA|IONOGRAMA|SODIO|POTASIO|CLORO|SEDIMENTO URINARIO|CLEARANCE|FILTRADO GLOMERULAR|EGF)\\b"
    },
    {
      system: "ABDOMEN",
      pattern: "\\b(HEPATOGRAMA|GOT|GPT|TGO|TGP|BILIRRUBINA|FOSFATASA ALCALINA|ECOGRAFIA ABDOMINAL|ECO ABDOMINAL|TAC (DE )?ABDOMEN|RX (DE )?ABDOMEN|RADIOLOGIA (DE )?ABDOMEN|FUNCION HEPATICA|PERFIL HEPATICO)\\b"
    },
    {
      system: "HEMODIN\xC1MICO",
      pattern: "\\b(TROPONINA|ECG|ELECTROCARDIOGRAMA|ECOCARDIOGRAMA|ECO CARDIOGRAMA|CATETERISMO|HEMODINAMIA|CORONARIOGRAFIA|CINECORONARIOGRAFIA|STENT|BNP|NT-PROBNP|HOLTER|ERGOMETRIA|ECO DOPPLER)\\b"
    },
    {
      system: "RESPIRATORIO",
      pattern: "\\b(GASOMETRIA|SATURACION|SAT O2|RX (DE )?TORAX|RADIOLOGIA (DE )?TORAX|TAC (DE )?TORAX|TAC TORACICO|ESPIROMETRIA|TORAX|PLEUROCENTESIS)\\b"
    },
    {
      system: "NEUROL\xD3GICO",
      pattern: "\\b(TAC (DE )?(CEREBRO|ENCEFALO|ENCEFALICA|CRANEO)|RMN|RESONANCIA|EEG|ELECTROENCEFALOGRAMA|PUNCION LUMBAR|LIQUIDO CEFALORRAQUIDEO)\\b"
    },
    {
      system: "QUIR\xDARGICO",
      pattern: "\\b(ANATOMIA PATOLOGICA|BIOPSIA|CURACION|DRENAJE)\\b"
    }
  ];
  var MARTIN_STUDY_RULES = [
    {
      system: "INFECCIOSO",
      pattern: "\\b(CULTIVO|UROCULTIVO|HEMOCULTIVO|PCR|PROCALCITONINA|SEROLOGIA|ANTIGENURIA|ANTIBIOGRAMA|HISOPADO|TEST RAPIDO|LEUCOCITOS|NEUTROFILOS|LINFOCITOS)\\b"
    },
    {
      system: "HEMATOL\xD3GICO",
      pattern: "\\b(HEMOGRAMA|COAGULACION|TP|KPTT|INR|FERRITINA|HEMOGLOBINA|PLAQUETAS|HEMATOCRITO|FROTIS|RETICULOCITOS)\\b"
    },
    ...DEFAULT_STUDY_RULES.filter(
      (rule) => !["INFECCIOSO", "HEMATOL\xD3GICO"].includes(rule.system)
    )
  ];
  var CLASICA_TEMPLATE = {
    id: "clasica",
    name: "Cl\xEDnica M\xE9dica \u2014 Cl\xE1sica",
    specialty: "Cl\xEDnica M\xE9dica",
    description: "Los 9 sistemas originales del plugin, con el enrutamiento de estudios est\xE1ndar.",
    builtin: true,
    source: "builtin",
    omitEmpty: false,
    uppercase: true,
    systems: [
      "NEUROL\xD3GICO",
      "HEMODIN\xC1MICO",
      "RESPIRATORIO",
      "INFECCIOSO",
      "RENAL",
      "HEMATOL\xD3GICO",
      "METAB\xD3LICO",
      "ABDOMEN",
      "QUIR\xDARGICO"
    ].map((name) => ({ name, guide: "" })),
    instructions: []
  };

  // src/guardians.ts
  var STOPWORDS = new Set(
    "CON,DEL,ENTRE,SOBRE,PARA,SIN,POR,LOS,LAS,UNA,UNO,QUE,COMO,SUS,ESA,ESE,EN,LA,EL,DE,Y,E,O,A,AL,SE,SU,UN".split(
      ","
    )
  );
  function norm(text) {
    return stripAccents(text.toUpperCase()).replace(/\s+/g, " ").trim();
  }
  function wordsOf(normalized) {
    return normalized.split(/[^A-Z0-9]+/).filter(Boolean);
  }
  function validYmd(day, month, year) {
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    if (year === void 0) return true;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }
  function extractDates(text) {
    const results = [];
    const re = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g;
    let match;
    while ((match = re.exec(text)) !== null) {
      const start = match.index;
      const before = start > 0 ? text[start - 1] : "";
      const end = start + match[0].length;
      const after = end < text.length ? text[end] : "";
      if (/[\d/]/.test(before) || /[\d/]/.test(after)) continue;
      const day = Number.parseInt(match[1], 10);
      const month = Number.parseInt(match[2], 10);
      let year;
      if (match[3]) {
        const parsed = Number.parseInt(match[3], 10);
        year = match[3].length === 2 ? 2e3 + parsed : parsed;
      }
      if (!validYmd(day, month, year)) continue;
      results.push({ raw: match[0], day, month, year, index: start });
    }
    return results;
  }
  var ANTIBIOTIC_TERMS = "ANTIBIOTICO,ATB,CEFALOSPORINA,CEFTRIAXONA,CEFOTAXIMA,CEFTAZIDIMA,CEFEPIMA,CEFUROXIMA,CEFAZOLINA,CEFADROXILO,CEFIXIMA,CEFPODOXIMA,AMOXICILINA,AMPICILINA,PIPERACILINA,TAZOBACTAM,PENICILINA,BENCILPENICILINA,BENZATINA,MEROPENEM,IMIPENEM,ERTAPENEM,AZTREONAM,VANCOMICINA,TEICOPLANINA,LINEZOLID,DAPTOMICINA,AZITROMICINA,CLARITROMICINA,ERITROMICINA,ESPIRAMICINA,MACROLIDO,LEVOFLOXACINA,CIPROFLOXACINA,MOXIFLOXACINO,NORFLOXACINA,METRONIDAZOL,ORNIDAZOL,CLINDAMICINA,GENTAMICINA,AMIKACINA,TOBRAMICINA,TRIMETOPRIMA,SULFAMETOXAZOL,COTRIMOXAZOL,NITROFURANTOINA,FOSFOMICINA,COLISTIN,COLISTINA,TIGECICLINA,DOXICICLINA,MINOCICLINA,TETRACICLINA,RIFAMPICINA,ISONIAZIDA,ETAMBUTOL,PIRAZINAMIDA,CLORANFENICOL,SULFASALAZINA,DAPSONA".split(",");
  var ANTIBIOTIC_PATTERNS = ANTIBIOTIC_TERMS.map((term) => new RegExp(`\\b${term}\\b`));
  var DAY_LINE_RE = /^-\s*D[IÍ]A\s+\d+/i;
  function compileStudyRules(rules) {
    const compiled = [];
    for (const rule of rules) {
      try {
        compiled.push({ system: rule.system, pattern: new RegExp(rule.pattern) });
      } catch (e) {
      }
    }
    return compiled;
  }
  var DEFAULT_COMPILED_RULES = compileStudyRules(DEFAULT_STUDY_RULES);
  var DRUG_TERMS = "ENOXAPARINA,HEPARINA,CLOPIDOGREL,ATORVASTATINA,ROSUVASTATINA,SIMVASTATINA,ASPIRINA,ACETILSALICILICO,CEFALOSPORINA,CEFTRIAXONA,CEFOTAXIMA,CEFTAZIDIMA,CEFEPIMA,CEFUROXIMA,CEFAZOLINA,CEFIXIMA,AMOXICILINA,AMPICILINA,PIPERACILINA,TAZOBACTAM,PENICILINA,BENCILPENICILINA,MEROPENEM,IMIPENEM,ERTAPENEM,VANCOMICINA,TEICOPLANINA,LINEZOLID,DAPTOMICINA,AZITROMICINA,CLARITROMICINA,ERITROMICINA,MACROLIDO,LEVOFLOXACINA,CIPROFLOXACINA,MOXIFLOXACINO,NORFLOXACINA,METRONIDAZOL,ORNIDAZOL,CLINDAMICINA,GENTAMICINA,AMIKACINA,TOBRAMICINA,TRIMETOPRIMA,SULFAMETOXAZOL,COTRIMOXAZOL,NITROFURANTOINA,FOSFOMICINA,COLISTIN,TIGECICLINA,DOXICICLINA,MINOCICLINA,TETRACICLINA,RIFAMPICINA,ISONIAZIDA,ETAMBUTOL,PIRAZINAMIDA,PREDNISONA,METILPREDNISOLONA,DEXAMETASONA,HIDROCORTISONA,SALBUTAMOL,IPRATROPIO,BUDESONIDA,FUROSEMIDA,ESPIRONOLACTONA,HIDROCLOROTIAZIDA,ENALAPRIL,LOSARTAN,AMLODIPINA,BISOPROLOL,CARVEDILOL,METOPROLOL,ATENOLOL,PROPRANOLOL,DIGOXINA,AMIODARONA,INSULINA,METFORMINA,OMEPRAZOL,PANTOPRAZOL,WARFARINA,RIVAROXABAN,APIXABAN,DABIGATRAN,PARACETAMOL,IBUPROFENO,DIPIRONA,MORFINA,TRAMADOL,ONDANSETRON,MIDAZOLAM,FENTANILO,PROPOFOL,NORADRENALINA,ADRENALINA,DOPAMINA,DOBUTAMINA,VASOPRESINA,MANITOL,LEVOTIROXINA,ALOPURINOL,COLCHICINA,METOTREXATO".split(",");
  var DRUG_SET = new Set(DRUG_TERMS);
  function levenshtein(a, b, max = 2) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const prev = new Array(b.length + 1);
    const curr = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      curr[0] = i;
      let rowMin = curr[0];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        rowMin = Math.min(rowMin, curr[j]);
      }
      if (rowMin > max) return max + 1;
      for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
    }
    return prev[b.length];
  }
  function nearestDrug(word) {
    if (DRUG_SET.has(word)) return word;
    if (word.length < 6) return void 0;
    let best;
    for (const term of DRUG_SET) {
      if (Math.abs(term.length - word.length) > 2) continue;
      const dist = levenshtein(word, term, 2);
      if (dist <= 2 && (!best || dist < best.dist)) best = { term, dist };
    }
    return best == null ? void 0 : best.term;
  }
  var PLAN_RETRO_PATTERNS = [
    /\bMEJOR[IÍ]A\b/,
    /\bMEJOR[OÓ]\b/,
    /\bEMPEOR\w*\b/,
    /\bSIN CAMBIOS\b/,
    /\bSIN HALLAZGOS\b/,
    /\bCON HALLAZGOS\b/,
    /\bRESULTADOS?\b/,
    /\bINFORME\b/,
    /\bAFEBRIL\b/,
    /\bNORMAL(?:ES)?\b/,
    /\bNEGATIV[OA]S?\b/,
    /\bPOSITIV[OA]S?\b/,
    /\bTOLERA\b/,
    /\bTOLER[OÓ]\b/,
    /\bDESCENSO\b/,
    /\bASCENSO\b/,
    /\bSE OBSERVA\b/,
    /\bSE EVIDENCIA\b/,
    /\bSE CONSTAT[OÓ]\b/,
    /\bYA REALIZAD[OA]S?\b/,
    /\bREALIZAD[OA]S?\b/,
    /\bCOMPLETAD[OA]S?\b/,
    /\bSUSPENDID[OA]S?\b/,
    /\bSE SUSPENDI[OÓ]\b/,
    /\bRETIRAD[OA]S?\b/,
    /\bSE RETIR[OÓ]\b/,
    /\bSE INICI[OÓ]\b/,
    /\bSE COMENZ[OÓ]\b/,
    /\bSE ADMINISTR[OÓ]\b/,
    /\bSE CARG[OÓ]\b/,
    /\bCAMBIO A\b/
  ];
  var PLAN_PROCEDURE_RE = /\b(STENT|CATETERISMO|HEMODINAMIA|CIRUG[IÍ]A|PROCEDIMIENTO|BIOPSIA|ENDOSCOPIA)\b/;
  var PLAN_DATE_RE = /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/;
  function isRetrospectivePlanClause(clause) {
    const normalized = norm(clause);
    if (!normalized) return false;
    if (PLAN_RETRO_PATTERNS.some((pattern) => pattern.test(normalized))) return true;
    return PLAN_PROCEDURE_RE.test(normalized) && PLAN_DATE_RE.test(normalized);
  }
  function planClausesOf(line) {
    const body = line.trim().replace(/^[-*]\s*/, "");
    const colon = body.indexOf(":");
    const hasLabel = colon > 0;
    const label = hasLabel ? body.slice(0, colon).trim() : "";
    const content = hasLabel ? body.slice(colon + 1).trim() : body;
    return {
      label,
      clauses: content.split(";").map((clause) => clause.trim()).filter(Boolean)
    };
  }
  function planOrientationViolations(plan) {
    const violations = [];
    const seen = /* @__PURE__ */ new Set();
    for (const rawLine of plan.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const { clauses } = planClausesOf(line);
      for (const clause of clauses) {
        if (!isRetrospectivePlanClause(clause)) continue;
        const key = clause.toUpperCase();
        if (seen.has(key)) continue;
        seen.add(key);
        violations.push({ kind: "plan-past", column: "plan", token: clause, context: line });
      }
    }
    return violations;
  }
  function cleanRetrospectivePlan(plan) {
    const removed = [];
    if (!plan.trim()) return { plan, removed };
    const keptLines = [];
    for (const rawLine of plan.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const cleanLine = line.replace(/^[-*]\s*/, "");
      const colon = cleanLine.indexOf(":");
      const hasLabel = colon > 0;
      const label = hasLabel ? cleanLine.slice(0, colon).trim() : "";
      const { clauses } = planClausesOf(line);
      if (!clauses.length) {
        keptLines.push(line);
        continue;
      }
      const kept = [];
      for (const clause of clauses) {
        if (isRetrospectivePlanClause(clause)) {
          removed.push(tf("\xCDtem de PLAN ya realizado o pasado: {item}", { item: clause }));
        } else {
          kept.push(clause);
        }
      }
      if (kept.length === clauses.length) {
        keptLines.push(line);
        continue;
      }
      const joined = kept.join("; ");
      const withPeriod = /\.\s*$/.test(line) && joined && !joined.endsWith(".") ? `${joined}.` : joined;
      if (hasLabel) {
        keptLines.push(
          `- ${label}: ${kept.length ? withPeriod : "SIN INDICACIONES REGISTRADAS"}`
        );
      } else if (kept.length) {
        keptLines.push(`- ${withPeriod}`);
      }
    }
    const next = keptLines.join("\n").trim() || "- SIN INDICACIONES REGISTRADAS";
    return { plan: next, removed };
  }
  function condensePlan(plan) {
    if (!plan.trim()) return plan;
    const items = [];
    for (const rawLine of plan.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const body = line.replace(/^[-*]\s*/, "").trim();
      if (!body) continue;
      if (/^SIN (?:INDICACIONES|DATOS|SISTEMA)/i.test(body)) {
        const item = body.toUpperCase().replace(/[.]+$/, "");
        if (!items.includes(item)) items.push(item);
        continue;
      }
      const colon = body.indexOf(":");
      const content = colon > 0 ? body.slice(colon + 1).trim() : body;
      if (!content) continue;
      for (const part of content.split(";")) {
        const clause = part.trim().replace(/^[-*]\s*/, "").replace(/[.]+$/, "").trim().toUpperCase();
        if (!clause) continue;
        if (!items.includes(clause)) items.push(clause);
      }
    }
    if (!items.length) return "- SIN INDICACIONES REGISTRADAS";
    return items.map((item) => `- ${item}`).join("\n");
  }
  function canonicalNumber(token) {
    return token.replace(/[.,]/g, "");
  }
  function stripDates(text) {
    return text.replace(
      /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g,
      (whole, d, m, y) => {
        const day = Number.parseInt(d, 10);
        const month = Number.parseInt(m, 10);
        const year = y ? Number.parseInt(y, 10) : void 0;
        return validYmd(day, month, year) ? " " : whole;
      }
    );
  }
  function extractNumbers(text) {
    const cleaned = stripDates(text);
    const re = /\d+(?:[.,]\d+)*/g;
    const out = [];
    let match;
    while ((match = re.exec(cleaned)) !== null) {
      out.push({ token: match[0], canonical: canonicalNumber(match[0]) });
    }
    return out;
  }
  function stripDayHeader(text) {
    const lines = text.split(/\r?\n/);
    let index = 0;
    while (index < lines.length && (!lines[index].trim() || DAY_LINE_RE.test(lines[index].trim()))) {
      index++;
    }
    return lines.slice(index).join("\n");
  }
  function dateKey(d) {
    return `${d.day}/${d.month}`;
  }
  function lineAt(text, index) {
    const start = text.lastIndexOf("\n", index) + 1;
    const endIdx = text.indexOf("\n", index);
    const line = text.slice(start, endIdx === -1 ? text.length : endIdx).trim();
    return line.length > 120 ? `${line.slice(0, 117)}\u2026` : line;
  }
  function significantWords(text) {
    return wordsOf(norm(text)).filter((word) => word.length > 2 && !STOPWORDS.has(word));
  }
  function isWordGrounded(word, sourceWords, sourceNormalized) {
    if (sourceWords.has(word)) return true;
    if (word.length >= 5) {
      const head = word.slice(0, 5);
      if (sourceNormalized.includes(head) || sourceNormalized.includes(word)) return true;
    }
    return false;
  }
  function isDiagnosisGrounded(item, source) {
    const sourceNormalized = norm(source);
    const sourceWords = new Set(wordsOf(sourceNormalized));
    const significant = significantWords(item);
    if (!significant.length) return true;
    const acronym = significant.map((word) => word[0]).join("");
    if (acronym.length >= 3 && sourceWords.has(acronym)) return true;
    const grounded = significant.filter(
      (word) => isWordGrounded(word, sourceWords, sourceNormalized)
    ).length;
    return grounded >= Math.max(1, Math.ceil(significant.length * 0.5));
  }
  function wordGroundedInSource(word, sourceWords) {
    if (sourceWords.includes(word)) return true;
    if (word.length < 5) return false;
    for (const sw of sourceWords) {
      if (Math.abs(sw.length - word.length) > 3) continue;
      if (levenshtein(word, sw, 2) <= 2) return true;
    }
    return false;
  }
  function groundingViolations(columns, source, hasImages = false) {
    var _a;
    const planViolations = planOrientationViolations(columns.plan);
    if (hasImages) return planViolations;
    const violations = [];
    const seen = /* @__PURE__ */ new Set();
    const push = (item) => {
      const key = `${item.kind}|${item.column}|${item.token}`;
      if (seen.has(key)) return;
      seen.add(key);
      violations.push(item);
    };
    const sourceNormalized = norm(source);
    const sourceWords = new Set(wordsOf(sourceNormalized));
    const sourceNumbers = new Set(extractNumbers(source).map((n) => n.canonical));
    const sourceDates = new Set(extractDates(source).map((d) => dateKey(d)));
    const sourceWordList = Array.from(sourceWords);
    for (const key of COLUMN_KEYS) {
      const text = key === "evolucion" ? stripDayHeader(columns[key]) : columns[key];
      for (const num of extractNumbers(text)) {
        if (!sourceNumbers.has(num.canonical)) {
          const idx = text.indexOf(num.token);
          push({
            kind: "number",
            column: key,
            token: num.token,
            context: lineAt(text, idx < 0 ? 0 : idx)
          });
        }
      }
      for (const date of extractDates(text)) {
        if (!sourceDates.has(dateKey(date))) {
          push({
            kind: "date",
            column: key,
            token: date.raw,
            context: lineAt(text, date.index)
          });
        }
      }
      const words = (_a = text.match(/[A-ZÁÉÍÓÚÜÑa-záéíóúüñ]{6,}/g)) != null ? _a : [];
      for (const rawWord of words) {
        const word = stripAccents(rawWord.toUpperCase());
        if (!nearestDrug(word)) continue;
        if (wordGroundedInSource(word, sourceWordList)) continue;
        push({
          kind: "medication",
          column: key,
          token: word,
          context: lineAt(text, Math.max(0, text.indexOf(rawWord)))
        });
      }
    }
    const dx = columns.diagnostico.toUpperCase();
    for (const line of dx.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("- ")) continue;
      const item = trimmed.slice(2).trim();
      if (!item || item.includes("SIN DIAGN\xD3STICOS REGISTRADOS")) continue;
      if (!isDiagnosisGrounded(item, source)) {
        push({ kind: "diagnosis", column: "diagnostico", token: item, context: trimmed });
      }
    }
    violations.push(...planViolations);
    return violations;
  }
  return __toCommonJS(mockupShared_exports);
})();
