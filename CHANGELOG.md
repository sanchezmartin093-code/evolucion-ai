# Changelog

## 1.28.0 — 2026-12-31

### Added
- **Rediseño móvil (UI/UX)**: cabecera de dos filas con camas, `Procesar` compacto siempre visible, `Entrega de guardia` como icono y menú `⋯`; `Nuevo día` ahora vive en el menú.
- Pestañas planas con indicador activo, auto-centrado al tocar y sin recuadros.
- **Lectura inmersiva**: `Datos` y `Recorrida` sin bordes ni scroll interno, con auto-crecimiento real del texto; `Pendientes` mantiene su flujo.
- Menú `⋯` por sección en DX/EVO/PLAN para modo revisión, historial, deshacer, límites y `Acortar con IA` (este último solo aparece si una columna excede el límite).
- Colchón inferior ampliado para que la navbar flotante de Obsidian no tape contenido.

### Fixed
- **Colapso de cabecera al scrollear**: el controlador acumula distancia en la dirección del gesto (funciona con scroll lento de 2–4 px/frame) y oculta la navbar flotante de Obsidian mientras se lee.
- Al cambiar de pestaña o cama se restablece el scroll y la cabecera vuelve a su estado expandido.
- El chip permanente `Guardado ✓` ya no ocupa una fila fija en móvil.
- `Acortar` solo se muestra cuando hay columnas excedidas.

## 1.27.1 — 2026-12-31

### Fixed
- **Entrega de guardia en Obsidian de escritorio**: corregido el error de arranque (`DOMTokenList.add` con clase con espacio en el botón WhatsApp) que impedía abrir la vista, sincronizar entrega ↔ cama y usar Volver.
- El smoke test real de Obsidian ahora verifica apertura de la entrega, sincronización bidireccional entrega ↔ panel y botón Volver.

## 1.27.0 — 2026-12-31

### Added
- **Laboratorio en la Entrega de guardia**: nueva columna editable con 6 grupos (BMP, coagulación, CBC, hepático, AGA, renal) en sigla + valor, extraída por la IA del texto/columnas; exportada a Word, Markdown, texto plano y WhatsApp.
- **Deshacer/Rehacer** en la Entrega de guardia (celdas, laboratorio y nombre de cama) y barra única: Volver, Generar, Word, A−/A+, WhatsApp y menú ⋯ con el resto.
- **Botones A−/A+** para cambiar el tamaño de letra de todas las columnas de la entrega.
- **Tipografía del tema** en las columnas clínicas y en la tabla de entrega (sin fuentes hardcodeadas).
- **Título amigable de la nota guardada** (`PÉREZ, JUAN` en vez del wikilink con carpeta y fecha).
- **Colapso de cabecera al scrollear en móvil** incluso mientras se edita el texto plano, con vuelta al subir.

### Fixed
- **Planes de la entrega** pasan siempre por el guardián: sin diagnósticos ni hechos pasados, solo indicaciones a futuro.
- **Word (.docx)**: tamaños fijos (título 10 pt, encabezados/tabla 8 pt, laboratorio 7 pt, subtítulo 9 pt), A4 horizontal y estilos válidos; corregido el XML que impedía abrir el .docx del mockup.
- **Botón Ir →** de la entrega reducido ~30% en móvil.

## 1.26.1 — 2026-12-31

### Fixed
- **Entrega de guardia enlazada al panel**: Diagnósticos y Planes ahora leen en vivo las columnas del panel (y al editarlos en la entrega se escriben de vuelta en la cama, con sincronización inmediata de las vistas abiertas); la primera línea de Datos de afiliación se mantiene sincronizada con el campo Paciente en ambos sentidos. El bloque de pendientes hechos se conserva/extrae al editar Planes. Tratamiento sigue siendo un campo propio de la entrega (IA/edición manual).

## 1.26.0 — 2026-12-31

### Added
- **PLAN guardian + concise format**: deterministic `plan-past` guardian strips already-done/past findings from PLAN, condenses diagnosis labels into short future-action bullets, and the prompt/column instruction now asks for concise future indications (e.g. `- SOLICITAR TOMOGRAFÍA`, `- PEDIR INTERCONSULTA`). Reprocessing the demo now visibly refreshes PLAN (360 → 150 → concise bullets).
- **Expand plain text**: full-screen editable plain-text modal wired to a new expand button; changes sync back to columns.
- **Vault wikilink**: saved note is shown as `[[Evoluciones/...]]` in the plain-text header and opens the note on click.
- **Per-column limit toggles**: checkbox in each column header (Diagnóstico/Evolución/Plan) enables/disables its limit without losing the configured value; master checkbox in the limits panel toggles all; settings also expose an enable toggle.
- **Adaptive typography in mockup**: fonts follow `--font-interface/--font-text/--font-monospace` variables with system fallbacks instead of hardcoded font stacks.

### Changed
- **Panel order**: Recorrida and Pendientes now sit above the consolidated plain-text box (and mobile stage rules keep them working in their tabs).
- Limit disabled state shows `sin límite` and ignores limits in auto-shorten, bed status and prompts.

### Fixed
- Mockup reprocessing now applies guardians/condensation instead of repeating the static demo plan.
- PLAN completeness no longer requires diagnosis labels for concise action bullets.

## 1.25.11 — 2026-12-31

### Fixed
- **Review warning**: mark `reloadViewBeds()` calls as intentionally fire-and-forget with `void` in `handoffView` and settings backup import, resolving the floating-promise warning introduced by making the helper async.

## 1.25.10 — 2026-12-31

### Changed
- **Listing-safe search metadata**: kept the manifest description within the community directory short-description limit (194/200 chars), English-only and keyword-focused for Obsidian search, while README/README.es keep expanded FAQ and Spanish terms for GEO.

## 1.25.9 — 2026-12-31

### Fixed
- **Handoff refresh**: **Generar** in *Entrega de guardia* now refreshes the table immediately after generating (previously `reload()` returned early while generation was still marked busy) and preserves the generated rows for the active bed by refreshing main-view beds before flushing.

### Changed
- **Discovery / search metadata**: descriptions now include clinical documentation, medical progress notes, lab photos, diagnosis/evolution/plan, ward handoff, SOAP templates, review and local Ollama/MedGemma terms; README adds Spanish search phrases and FAQs.
- **README GEO/SEO**: added concise FAQ sections in English and Spanish, clearer entity introduction and keyword-rich headings while keeping the visual walkthrough.
- **GitHub metadata**: repository description and topics expanded for clinical/medical AI discoverability.
- Added `npm run capture:readme` to regenerate README screenshots/GIFs from a real isolated Obsidian instance with synthetic data.

## 1.25.8 — 2026-12-31

### Changed
- **Vault enumeration reduced**: templates are read by traversing only the configured templates folder (`getFolderByPath`) instead of scanning all vault Markdown files.
- **Destructive buttons**: feature-detect `setDestructive()` at runtime and fall back to the legacy warning class, keeping `minAppVersion` 1.11.4 compatibility without using the deprecated `setWarning()` call.

## 1.25.7 — 2026-12-31

### Changed
- Use `createSpan` in the limits panel and add a `getSettingDefinitions()` override for Obsidian settings search metadata (imperative settings remain in `display()`).

## 1.25.6 — 2026-12-31

### Changed
- **More Obsidian review cleanup**: removed remaining CSS warnings (`display: contents` replaced with flex, removed `clip-path` and `:has` by toggling a `.has-content` class via MutationObserver), use `createSpan` in the limits panel. Remaining review items are non-blocking (declarative settings API, `setWarning` deprecation, two behavior recommendations).

## 1.25.5 — 2026-12-31

### Fixed
- **Review compatibility**: keep `setWarning()` instead of `setDestructive()` so the plugin does not use Obsidian APIs newer than `minAppVersion` 1.11.4.

## 1.25.4 — 2026-12-31

### Changed
- **Review warnings cleanup**: use `window.setTimeout/clearTimeout`, reject IndexedDB promises with `Error`, type regex callback args, remove unnecessary assertions/casts, use `setCssStyles`/`setCssProps` everywhere, use `FileManager.trashFile`, `setDestructive`, Obsidian `createEl` and global `createEl` helpers; sanitize XML control chars without a control-char regex.
- **CSS cleanup**: removed duplicate properties and `!important` overrides; reduced lint warnings.
- **Docs**: README/README.es updated for the current UI (no mobile bottom bar, single-row toolbar, PACIENTE field, gallery button, review mode, history, onboarding, cost estimate, shortcuts).

## 1.25.3 — 2026-12-31

### Fixed
- **README title** now matches the manifest name `Evolucion AI` (directory README check).

## 1.25.2 — 2026-12-31

### Fixed
- **Obsidian review**: replaced direct static style assignments with Obsidian's `setCssStyles` / `setCssProps` helpers (`handoffRows`, `handoffView`, `uiUtils`, `view`) to satisfy the `obsidianmd/no-static-styles-assignment` rule.
- **Release notes**: release workflow now creates the GitHub release with a description.

## 1.25.1 — 2026-12-31

### Fixed
- **Manifest name**: renamed display name to `Evolucion AI` (Basic Latin only) to meet the Obsidian Community directory manifest naming guidelines.

## 1.25.0 — 2026-12-31

### Added
- **Modo revisión inline**: overlay con `<mark>` dentro de cada textarea de DX/EVO/PLAN para datos sin respaldo (fármacos, fechas, números, diagnósticos), contorno de columna y confirmación al copiar/compartir (activando el modo revisión automáticamente).
- **Historial y deshacer por cama**: versiones de columnas con diff por líneas, origen (IA / manual / Nuevo día), restaurar/deshacer sin duplicar entradas y persistencia en el backup JSON.
- **Primeros pasos**: guía de 3 pasos (proveedor/conexión → ejemplo → primera nota) que se abre sola la primera vez y guarda el progreso en Ajustes del plugin.
- **Costo estimado**: chip de costo antes de procesar, precios de entrada/salida configurables por modelo, chip de costo en la Entrega y aviso si se supera el presupuesto diario de tokens.
- **UX**: atajos `Ctrl/Cmd+Enter`, `Alt+N`, `Alt+E`, `Alt+R`, `Alt+Z`; indicador **Guardando… / Guardado ✓**; doble clic/toque para renombrar cama; arrastrar pestañas de camas para reordenar; botón **Nuevo día** en la barra superior.
- **Galería / Google Fotos**: botón **Cargar desde Google Fotos o galería** con miniaturas reales (y se quitó el duplicado **Adjuntar fotos**).

### Changed
- **Menú reorganizado y sin duplicados**: secciones **Cama**, **Procesar y exportar** y **Ajustes**; se quitaron del menú las acciones que ya están en la barra superior o en la barra de herramientas.
- **Campo de paciente** simplificado a solo nombre (**PACIENTE**); barra de herramientas móvil en una sola fila.
- **Barra inferior móvil eliminada**: las acciones quedan en la barra de herramientas, las columnas muestran **Copiar** y el texto plano **Copiar todo**.
- **Smoke real de Obsidian** ampliado para verificar onboarding (3 pasos), historial y modo revisión inline.

## 1.24.0 — 2026-12-31

### Fixed
- **Entrega de guardia no longer gets stuck blank when the AI fails/returns empty**: all-`SIN DATOS` saved handoffs are discarded on reload (`hasUsableHandoff`), `handoffRowData` falls back to local columns + done pendientes, and `syncHandoffPendingInBed` ignores blank rows. If the model returns an empty handoff it is treated as an error instead of a phantom success; provider failures/empty responses show the error notice/status and **Nota / Word / Copiar** still work with the visible fallback cells. Docs (HANDOFF, FAQ) updated; versions bumped to 1.24.0.

## 1.23.0 — 2026-12-31

### Fixed
- **Mobile bottom bar no longer hides under Obsidian's floating navbar/FAB**: the navbar reserve relied on `--navbar-height`/`--navbar-bottom-offset` and `body.is-mobile` classes that are missing in some real mobile setups, leaving the reserve at 0. Added a `@media (max-width: 760px)` fallback for `.evolucion-root` and `.evolucion-handoff-shell` (92px + safe area + 8px when the vars are absent), kept the `is-mobile`/`is-phone` rules, and raised the var fallbacks. The bottom bar (Fotos/Procesar/Entrega; Acortar/Copiar/Entrega) now clears the native pill + button.
- **Handoff table no longer disappears behind the keyboard**: `HandoffView.updateViewportLayout()` detects the mobile keyboard (visualViewport shrink while editing), toggles `.is-keyboard-open` on the shell (CSS drops the bottom navbar reserve and guarantees min-height), and sets an explicit shell height from the visible viewport so the flex table keeps real height while typing. Called on focusin/focusout, window + visualViewport resize/scroll, reload and layout changes; cleared in fullscreen/wide layouts. CSS fallback under `@media (max-width:760px)` also reserves the navbar for the handoff shell when Obsidian classes are absent.
- **Real Obsidian smoke expanded**: also opens **Entrega de guardia** and verifies table rows/cells/controls and a non-zero scroll area; docs/OBSIDIAN-SMOKE manual checklist now includes the mobile navbar/keyboard check.

## 1.22.0 — 2026-12-31

### Changed
- **Plain-text controller extracted**: added `src/plainText.ts` (`PlainTextController` + `PlainTextHost`): complete plain-text composition (patient + DX/EVO/PLAN uppercase), debounced two-way sync back to columns/patient, copy plain, native share with copy fallback, WhatsApp (`–` bullets, long-text fallback), mailto and share-button visibility. `EvolucionView` delegates and only wires DOM events/refs; `plainEditTimer`/`skipPlainSync` live in the controller now. New unit tests (`tests/plainText.test.ts`) cover composition, sync callbacks and debounced scheduling.
- **Sticky header builder extracted**: `buildBedsNavSection` in `src/viewSections.ts` builds the bed chips container + **Menú ▾** + 7 nav tabs; `onOpen` only wires the menu/nav listeners. Removed `buildBedsBar`/`buildNav` from `view.ts`, which is now ~1.934 lines (from ~2.750 in 1.13); `plainText.ts` 200.
- **Fixed**: `PlainTextController` was initially constructed after the result columns called `updateCounter`, so opening the view failed with `Cannot read properties of undefined (reading 'updatePlainText')`; construction moved before column setup (caught by the real Obsidian smoke).
- Real Obsidian smoke script improved: waits for `onLayoutReady`, gives initialization time, forces disable/enable after attaching page/console error listeners, and prints diagnostics on failure.
- Docs updated (README source layout, DEVELOPMENT); versions bumped to 1.22.0.

## 1.21.0 — 2026-12-31

### Changed
- **Handoff rows extracted**: `src/handoffRows.ts` now builds the table body (`renderHandoffRows`: per-bed name input, **Ir →**, 4 editable cells with labels/placeholders, empty row) through a `HandoffRowsHost` callback interface; `HandoffView.renderRows()` only supplies callbacks and updates summary/sizes. `handoffView.ts` is ~731 lines (from ~1.111 in 1.13).
- **More view builders extracted**: `buildMobileBarSection` moved the sticky bottom mobile bar DOM to `src/viewSections.ts`; `fillTemplateMenu` moved the global/bed template picker to `src/viewMenus.ts` (with a new unit test). `EvolucionView.buildMobileBar/openTemplateMenu` now only wire refs/callbacks. `view.ts` is ~2.111 lines.
- Docs updated (README source layout, DEVELOPMENT); versions bumped to 1.21.0.

## 1.20.0 — 2026-12-31

### Changed
- **Handoff DOM extracted**: added `src/handoffDom.ts` with `buildHandoffDom` (header/titles/actions, ⋯ menu with Regenerar/Copiar/WhatsApp/Nota, font select with initial size validation, status, sticky ▾ restore button, table/colgroup/thead with resizer handles/tbody) plus `FONT_SIZES` / `FONT_SIZE_DEFAULT` / `HandoffDomRefs`. `HandoffView.build()` now only assigns refs, loads saved column widths, applies the initial font size and registers listeners; scroll listeners use `this.scrollEl`. Removed unused `setIcon`/`whatsappIconSvg`/`FONT_SIZES` imports from the view.
- `handoffView.ts` is ~806 lines (from ~1.111 in 1.13; ~971 in 1.19); `view.ts` ~2.166; `handoffDom.ts` 249. Docs updated (README source layout, DEVELOPMENT); versions bumped to 1.20.0.

## 1.19.0 — 2026-12-31

### Changed
- **Output section DOM extracted**: added `buildOutputSection` to `src/viewSections.ts` (empty state with Procesar ahora/Ir a Datos, result columns with title/counter/copy/textarea, review checklist chip/body, plain-text toolbar with Copiar todo/Compartir/WhatsApp/Correo + textarea). `EvolucionView.onOpen` now only registers boxes, listeners and refs for that section; unused imports/fields removed. `view.ts` is ~2.166 lines (from ~2.750 in 1.13; ~2.257 in 1.18).
- Docs updated (README source layout, DEVELOPMENT); versions bumped to 1.19.0.

## 1.18.0 — 2026-12-31

### Changed
- **DOM builders extracted from `onOpen`**: added `src/viewSections.ts` with `buildFeedbackSection` (status, progress, stop, saved note, stale banner + Actualizar con IA button, raw model response) and `buildPrevInputSection` (EVOLUCIONES PREVIAS heading/help, patient field, boxed previous-evolutions textarea + Pegar/Copiar/Cargar ejemplo). `onOpen` now just assigns refs and registers listeners; `view.ts` is ~2.257 lines (from ~2.750 in 1.13; ~2.339 in 1.16). Minor formatting cleanup around the plain-text toolbar.
- Docs updated (README source layout, DEVELOPMENT); versions bumped to 1.18.0.

## 1.17.0 — 2026-12-31

### Changed
- **Handoff fullscreen/rotate controller extracted**: moved the fullscreen + rotate state machine out of `HandoffView` into `src/handoffLayout.ts` (`HandoffLayoutController` + `HandoffLayoutHost`): browser fullscreen fallback, orientation lock/unlock, auto-unrotate when the viewport returns to landscape, restore-on-fullscreen-exit (Back/Esc), rotate button visibility and quiet cleanup on close/back. `handoffView.ts` is now ~971 lines (from ~1.111 in 1.13) and only wires DOM events to the controller; resizer uses `layout.isRotated()`.
- Docs updated (README source layout, DEVELOPMENT view modules); versions bumped to 1.17.0.

## 1.16.0 — 2026-12-31

### Changed
- **Limits editor extracted**: moved the per-column text-limit UI (inputs, unit select, restore defaults, open/scroll, settings sync) from `EvolucionView` into `src/limitsPanel.ts` (`LimitsPanel` + `LimitsPanelHost`). `view.ts` is now ~2.340 lines (from ~2.750 in 1.13); DOM ids/classes and behavior are unchanged (E2E limits test still passes).
- Docs updated (README source layout, DEVELOPMENT view modules); versions bumped to 1.16.0.

## 1.15.0 — 2026-12-31

### Added
- **Real Obsidian smoke script** (`scripts/obsidian-smoke.mjs`, `npm run smoke:obsidian`): launches an isolated Obsidian instance (temporary `--user-data-dir` + synthetic vault, real vault untouched), copies the built plugin, enables it, connects over CDP with Playwright and verifies plugin load/version, registered commands, settings tab, opening the main view, previous-evolutions box + Paste/Copy/Load example buttons, 3 result columns, 7 nav tabs, Recorrida/Pendientes panes and the stale banner; cleans up the profile/vault and exits non-zero on failure. Verified locally against real Obsidian 1.14.0 (result: all checks OK). CI has no Obsidian binary, so this stays an optional local release gate.

### Changed
- **More view decomposition / centralized state**: added `src/bedState.ts` (`markBedProcessed`, `resetBedProcessing`, `isProcessedStale`, `bedProcessingSignature`, `bedExtrasBlock`) so `processedSig` / `processedExtras` invariants live in one place, and `src/viewMenus.ts` (`fillMainMenu`, `MainMenuHost`) for the consolidated menu. `view.ts` dropped further (~2.537 → ~2.436 lines; originally ~2.750 in 1.13). Unit tests for both modules; docs (README, DEVELOPMENT, OBSIDIAN-SMOKE) updated; versions bumped to 1.15.0.

## 1.14.0 — 2026-12-31

### Changed
- **Smaller views / clearer modules**: extracted the Recorrida + Pendientes panes and pure helpers into `src/extrasPanel.ts` (`ExtrasPanel`, `isExtrasStale`, pending mutations) and handoff table helpers into `src/handoffTable.ts` (`HANDOFF_COLUMNS`, `handoffRowData`, `handoffIsOutdated`, `syncHandoffPendingInBed`, `handoffPendingBlockFor`); `view.ts` and `handoffView.ts` now delegate to them (view.ts ~2.750 → ~2.540 lines, handoffView.ts ~1.110 → ~1.070 lines). Behavior unchanged.
- **Plugin lifecycle smoke test**: added `tests/pluginLifecycle.test.ts` and expanded `tests/stubs/obsidian.ts` (Plugin/ItemView/Modal/Menu/WorkspaceLeaf/setIcon/getLanguage, registration recording, data persistence, SecretStorage). It boots `EvolucionPlugin.onload()` and asserts views/commands/ribbon icons/settings tab registration, settings defaults, legacy API-key migration to SecretStorage without keys in `data.json`, local/remembered remote-consent paths and `onunload`. Added `docs/OBSIDIAN-SMOKE.md` manual checklist for the real app (CI has no Obsidian binary).
- Unit tests for `extrasPanel`/`handoffTable` pure helpers; docs updated (README, DEVELOPMENT, OBSIDIAN-SMOKE); versions bumped to 1.14.0.

## 1.13.0 — 2026-12-31

### Added
- **Deterministic concise-Planes guard** (`ensureConciseHandoffPlanes` in `src/handoff.ts`): if the model's Planes answer exceeds 4 bullets, 420 characters, any line over 120 characters, or repeats a diagnosis (starts with a diagnosis line), it is replaced by the deterministic action-only extraction from the PLAN column (`concisePlanesFromPlan`). Short, valid AI answers are kept; done pendientes still append as the short `- PENDIENTES REALIZADOS` block. Applied in `handoffFromFields` (AI parse and fallback).
- **Shared mockup bridge** (`src/mockupShared.ts` → generated `mockup/shared.js`, global `window.EvolucionShared`): the mockup now delegates recorrida/pendientes blocks, signatures, concise Planes and pending-handoff helpers to the same pure source as the plugin instead of maintaining copied implementations. Labels are passed localized for the English mockup. `npm run build` regenerates both `main.js` and `mockup/shared.js`; `tests/mockupShared.test.ts` covers the bridge.

### Changed
- Docs updated (README EN/ES, HANDOFF, DEVELOPMENT) for the Planes guard and shared mockup logic; versions bumped to 1.13.0.

## 1.12.0 — 2026-12-30

### Added
- **Local stale banner with explicit AI update** (`#staleBanner` / `#staleUpdateBtn`, `.evolucion-stale` in the real plugin and mockup): editing the Recorrida, toggling/adding/removing a pendiente, or changing an include flag **never calls the AI automatically**. The bed is marked pending and the banner says *“Evolución desactualizada por cambios en recorrida o pendientes. No se envió nada a la IA.”* with an **Actualizar con IA / Update with AI** button; nothing is sent (no token cost) until the user presses it or runs Procesar/Procesar pendientes.
- `BedRecord.processedExtras` records the extras block used by the last processing run so the view can tell when the processed columns no longer match the included Recorrida/done pendientes; it resets on clear bed / new day.

### Changed
- Mockup parity for the stale banner (shown on local edits after processing, hidden after the explicit update; the EVO stays stale in between). E2E covers banner visibility/text, no live EVO rewrite, and clicking **Actualizar con IA**. Docs updated (README EN/ES, WORKFLOW, DEVELOPMENT, FAQ); versions bumped to 1.12.0.

## 1.11.0 — 2026-12-30

### Changed
- **Recorrida and done pendientes now go through the AI on rerun**: when their pane toggle is on, the pipeline adds `<recorrida_y_pendientes>` to the user prompt and treats it as valid source in the veracity guardians, so the model reruns and updates **Diagnóstico, Evolución and PLAN together**. The deterministic EVO suffix (`evoExtras`/`syncEvoExtras`) was removed; editing the Recorrida, toggling a pending, or changing the include flags marks the bed **pending** (via `processingSignature`/`isBedPending` including the extras block) and the model must be rerun to apply changes. Plain text, saved notes, and exports reflect the rerun. Toggling a pane off excludes its data from the AI prompt.
- **Concise handoff Planes**: the handoff prompt now demands only concrete next actions (studies/procedures, consultations, controls, disposition), max 4 short bullets, with no repetition of diagnoses, antibiotics, doses, or treatments; the fallback (`concisePlanesFromPlan`) deterministically extracts only action clauses from the PLAN column instead of copying it. Done pendientes remain as the short `- PENDIENTES REALIZADOS` block in Planes.
- Mockup simulates the rerun on Procesar (does not rewrite the EVO live) and uses the concise Planes derivation; tests updated. Docs updated (README EN/ES, WORKFLOW, HANDOFF, DATA-AND-PRIVACY, DEVELOPMENT, PRIVACY, FAQ); versions bumped to 1.11.0.

## 1.10.0 — 2026-12-30

### Added
- **Include/hide button per pane** in Recorrida and Pendientes: **Incluir en EVO ✓ / Oculto en EVO** (`aria-pressed`) hides or shows only that block in the EVO (and the complete plain text / note / exports) without deleting the notes or tags. Per-bed flags `includeRecorrida` / `includePendientes` default to true and persist in local drafts.
- **Done pendientes in the handoff (Entrega de guardia)**: the **Planes** column now includes a deterministic `- PENDIENTES REALIZADOS` block with the pendientes marked done (uppercase bullets). Synced live when the handoff reloads or is generated, replaced without duplication (`HandoffData.pendingBlock`), hidden by the same Pendientes toggle, and never sent to the handoff model prompt. Undone pendientes and the Recorrida text are not added to Planes.
- Shared handoff helpers `buildDonePendingHandoffBlock`, `joinHandoffPlanes`, `syncHandoffPendingBlock` with unit tests; `buildEvoExtrasBlock` now respects the include flags.

### Changed
- Mockup parity for both toggles and handoff Planes; E2E covers hide/show (no duplicates), plain-text propagation, and handoff inclusion/exclusion. Docs updated (README EN/ES, WORKFLOW, HANDOFF, DATA-AND-PRIVACY, DEVELOPMENT, PRIVACY, FAQ); versions bumped to 1.10.0.

## 1.9.0 — 2026-12-30

### Added
- **Recorrida and done Pendientes now flow into the evolution**: the Recorrida text and only the pendientes marked **done / hecho** are appended automatically at the end of the **EVO** column (`RECORRIDA` and `PENDIENTES REALIZADOS` blocks). Because the EVO feeds the plain text (**Enviar**), the saved `.md` note, and **Export all**, the blocks appear in both the day's evolution and the complete output; undone pendientes are not added.
- Live synchronization: checking/unchecking a pending, removing it, or editing the Recorrida updates the EVO immediately; the managed suffix is replaced without duplication. The saved note is kept in sync.
- Shortening shortens the EVO base without sending the extras block to the model, then re-appends it unchanged.
- Shared helpers `buildEvoExtrasBlock` / `appendEvoExtras` in `src/core.ts` with unit tests; `BedRecord.evoExtras` tracks the managed suffix.

### Changed
- Mockup parity for pre- and post-process appending and live updates; E2E covers EVO + plain-text inclusion, unchecking/rechecking, removal, and recorrida edits with no duplicate block. Docs updated (README EN/ES, WORKFLOW, DATA-AND-PRIVACY, DEVELOPMENT, PRIVACY, FAQ); versions bumped to 1.9.0.

## 1.8.0 — 2026-12-30

### Changed
- Removed the **WhatsApp** and **Email** icon buttons from the mobile bottom action bar (`#barWa`, `#barMail` in the mockup/fixture; `barWaBtn`/`barMailBtn` in the plugin). They remain available in the plain-text toolbar (**Enviar**) and in the handoff actions; the mobile bar now shows Acortar, Copiar, and Entrega (plus Fotos/Procesar in Datos).
- Cleaned up their CSS, mockup JS bindings, E2E checks, real-styles fixture, README/docs wording; versions bumped to 1.8.0.

## 1.7.0 — 2026-12-30

### Added
- **Compact previous-evolutions box** in the **Datos** tab: a smaller boxed textarea with its own scroll and **Pegar / Paste**, **Copiar / Copy**, and **Cargar ejemplo / Load example** buttons. Pasting appends clipboard text with a confirmation notice; copying gives button feedback. Only this field is boxed; columns and plain text stay borderless and auto-growing.
- **Recorrida (Ward round)** tab: per-bed free-text notes for decisions made during the medical round (new medications, consultations, requested tests…).
- **Pendientes (Pending)** tab: per-bed tag-style checklist; add items with **Agregar / Add** or Enter, each tag has a square checkbox for **done / not done**, a remove (×) button, and a done/total counter.
- Per-bed persistence for both new tabs in IndexedDB drafts (`BedRecord.recorrida` / `BedRecord.pendientes`); old records normalize on load, `isBedEmpty` accounts for them, and clear-bed resets them. They are local-only (not sent to the AI).
- English translations, mockup parity, E2E coverage (copy/paste box, Recorrida/Pendientes per bed, pending toggle/remove, English labels, 44 px targets, real-CSS fixture stages, boxed input scroll) and unit tests for bed emptiness.

### Changed
- Mobile tab strip now shows seven tabs (**Datos · Recorrida · Pendientes · DX · EVO · PLAN · Enviar**) and scrolls horizontally on narrow screens; tab labels/buttons keep 44 px targets. On mobile the new tabs hide the input/results pane; on desktop both new panels appear below the results.
- Docs (README EN/ES, WORKFLOW, DATA-AND-PRIVACY, DEVELOPMENT, PRIVACY, FAQ) updated; versions bumped to 1.7.0.

## 1.6.0 — 2026-12-30

### Added
- **Remote-send consent**: before the first clinical send to a remote host (processing, handoff generation, shortening), a modal names that host and asks for confirmation; the accepted host is remembered per host in `remoteConsentHost`. Local/LAN/Ollama endpoints never prompt.
- **Privacy mode** at the top of Settings: one-click **Use cloud** (Gemini) or **Use local Ollama** choice, with the remote-consent explanation and the local endpoint hint.
- **Accessibility pass**: visible `:focus-visible` outlines, `role="status"`/`aria-live="polite"` status, `role="progressbar"` with `aria-valuenow`, `prefers-reduced-motion` support, 44 px mobile touch targets (40 px in rotated fullscreen), scrollable handoff ⋯ menu, and WCAG AA dark/light contrast checks in E2E fixtures.
- Pure `src/interaction.ts` module (`ScrollCollapseController`, editable-focus detection, narrow-panel check, auto-grow helper) with unit tests.

### Changed
- **Robust scroll collapse** in the main panel, handoff view and mockup: pauses while an editable field or handoff cell has focus (keyboard open), requires real scrollable content (`minScrollable`), and uses hysteresis + a short cooldown instead of a single threshold; resets on viewport resize/restore.
- Handoff default font size is now **12 px** (still configurable 7–24 px).
- Refactored modal construction (remote-consent modal added; legacy plain-text modal removed) and extracted interaction helpers from `view.ts`/`handoffView.ts`.
- README/README.es/docs updated (English/Spanish) for consent, privacy mode, accessibility, touch sizing and the refactor; versions bumped to 1.6.0.

### Fixed
- Scroll collapse no longer flickers near the threshold or hides controls while typing on mobile.

## 1.5.0 — 2026-12-30

### Added
- Clear guidance above the borderless input: compact heading **EVOLUCIONES PREVIAS**, helper line *“Copiá y pegá acá los datos de las evoluciones previas o cargá los datos de las evoluciones previas.”*, the same text as the empty-field placeholder (with a taller empty state so it is fully readable), and a **Cargar ejemplo / Load example** button in the intro that loads the fictional demo case into the active bed (mockup) / adds the example bed (real plugin).
- English translations and mockup DOM translation for the new strings; E2E checks placeholder/helper/button and demo loading; desktop intro also shows the helper and button.

## 1.4.0 — 2026-12-30

### Changed
- Removed the **Expand plain text** button/feature: plain text now grows in place on mobile, so the full-screen modal is unnecessary.
- Mobile bottom action bar now includes compact **WhatsApp** and **Email** icon buttons (next to **Copiar / Copy**) that open the configured `wa.me` / `mailto:` flows; the generic **Compartir** button was removed from the bottom bar (Share remains available in the plain-text header and Export all). Removed the expand button from the plain-text header and mockup.
- Docs updated (English/Spanish) and E2E adjusted (expand button gone, bottom-bar share icons checked in Spanish/English/Pixel 9 and real-CSS fixtures).

## 1.3.1 — 2026-12-30

### Fixed
- Pixel 9 E2E hit-check helper scrolls a target into view before asserting it is unobstructed, removing a Linux/font-metric flake on **Límites de texto → Restaurar**.

## 1.3.0 — 2026-12-30

### Changed (mobile reading mode)
- Removed nested boxes/cards and **inner scroll** from the main input, DX/EVO/PLAN columns, and plain-text editor on mobile: they are now borderless/transparent, auto-grow to full content height, and the whole panel scrolls with one finger. Added a compact **PEGAR TODAS LAS EVOLUCIONES / PASTE ALL PROGRESS NOTES** heading above the input.
- Column wrappers are no longer cards on mobile; over-limit indication moves to the column title color; focus borders removed.
- The bottom action bar now also collapses on scroll down together with the top block (slide/fade), restoring on scroll up or near top, for full-screen reading.
- Auto-size logic in both the real plugin (`autosizeField`/`scheduleAutosize`, disabled above 760 px container width) and the mockup; docs and E2E updated (new test for borderless/auto-growing text, bottom-bar collapse assertions).

## 1.2.2 — 2026-12-30

### Fixed
- Pixel 9 handoff E2E: after the sticky-column/vertical-scroll checks, reliably restore the collapsed header (scroll to top, then use the **▾** restore button if still collapsed) before opening the ⋯ menu. Fixes Linux CI timing where a scroll-up event lands inside the collapse-clamp guard window.

## 1.2.1 — 2026-12-30

### Fixed
- Handoff scroll collapse no longer re-expands by itself when collapsing the header changes the scroll range and clamps `scrollTop` to 0 (near-bottom/short tables). Added a floating **▾ / Mostrar controles / Show controls** restore button visible only while collapsed, and ignored scroll events caused by the collapse layout change.
- E2E collapse test made deterministic across platforms (desktop test uses a shorter viewport and restores via the restore button; mobile still verifies auto-restore on scroll up).
- Real-styles fixtures cover the collapsed state and restore button.

## 1.2.0 — 2026-12-30

### Added
- **Auto-collapse on scroll (mobile & handoff)**: the main sticky top block (beds + tabs) slides up when scrolling down and returns on scroll up / near top, freeing space for the text and data. In **Entrega de guardia**, scrolling the table down hides the header (title/chips/actions) to maximize the table; scrolling up restores it. Implemented in the real plugin (`src/view.ts`, `src/handoffView.ts`), styles (`styles.css`), and mockup; covered by Playwright tests and real-CSS fixtures.

### Fixed / Docs
- Updated English and Spanish documentation and changelog for the collapse behavior; E2E/real-styles tests extended (25 plugin tests + 3 real-style tests per project combo).

## 1.1.0 — 2026-12-30

### Added
- **Bilingual UI (Spanish / English)**: Settings → Evolución AI → **Idioma / Language** with Automatic (follows Obsidian), Español, and English. `tr`/`tf` helpers with a typed source dictionary in `src/i18n.ts`; notices, menus, modals, settings, handoff view, errors, and guardian warnings are localized. UI language changes apply in Settings immediately; reopen panels/handoff views to refresh their labels.
- **English mockup** via `?lang=en` or the language item in **Menú ▾** (generated `mockup/i18n.js`), with E2E coverage for the English interface.
- **Expanded English documentation**: docs/GETTING-STARTED, WORKFLOW, TEMPLATES, PROVIDERS, HANDOFF, DATA-AND-PRIVACY, TROUBLESHOOTING, FAQ, and DEVELOPMENT guides; updated English README and Spanish README with language notes.
- Unit tests for i18n (language resolution, dictionary completeness for all `tr`/`tf` keys, translations).

### Refactored
- Split settings model/merge/secrets helpers into `src/settingsModel.ts`; `src/settings.ts` now only contains the settings tab UI (re-exports model for compatibility).
- Extracted all modals from `src/view.ts` into `src/viewModals.ts` (confirm, image preview, plain-text editor, bed name, export all).
- Added `src/i18n.ts` and translated errors/warnings in `core`, `guardians`, `ai`, `draft`, `images`, `handoff`, `uiUtils`, `main`, `view`, `handoffView`, and settings.
- Mockup localization generated from the same dictionary as the plugin.

### Fixed
- i18n-related message consistency (counters, token estimate, confirmations, generation/export/status messages, API/quota errors).
- (from 1.0.0) SecretStorage keys, HTTPS-only remote endpoints, settings-based prefs, synthetic example, CI, release validation, privacy/security docs.

## 1.0.0 — 2026-12-30

First public-release candidate.

### Security and privacy
- API keys moved to **Obsidian SecretStorage** (requires Obsidian **1.11.4+**); legacy keys in `data.json` are migrated and removed automatically.
- Remote provider endpoints now require **HTTPS**; plain HTTP is limited to localhost, private LAN addresses, `.local`, or local `ollama` hostnames. Ollama detection no longer treats arbitrary remote hosts as local.
- UI preferences (advanced mode, handoff font size, handoff column widths) moved from `localStorage` to plugin settings (`data.json`) and removed from browser storage.
- Added [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), English README, privacy/network disclosures, and PHI guidance.

### Added
- “Cargar ejemplo” synthetic demo case (ribbon-free: key banner, main menu, and settings onboarding).
- English documentation (`README.md`); Spanish docs moved to `README.es.md`.
- CI workflow (typecheck, unit tests, build, Playwright E2E), release tag/manifest validation, issue templates, PR template, and contributing guide.
- Manifest `authorUrl`, clearer AI description, and `minAppVersion` set to 1.11.4.

### Fixed
- Word export is a real standard `.docx` (Office Open XML ZIP) with preview/download fallback in the mockup.
- Mobile Pixel 9 (360×732) touch targets, handoff header layout, sticky topbar/navbar reserve, and rotated fullscreen controls.
- Earlier 0.9.x fixes: consolidated menu/focus mode, removed duplicated quick bar and paste button, handoff “Ir →” opens the patient, controlled nav/settings layout.

## 0.9.3 and earlier
- Iterative development releases: mobile-first panel, beds, templates, guardians, multi-provider AI, handoff table, `.docx` export, Playwright E2E, accessibility/touch fixes.
