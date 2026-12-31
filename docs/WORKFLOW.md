# Daily workflow

## Interface overview

**Desktop and mobile share the same data model.** On mobile the layout is optimized for a 360–412 px viewport:

- **Sticky top block**: bed chips + **Menú ▾ / Menu ▾** + five tabs (**Datos/Data · Recorrida/Ward round · Pendientes/Pending · DX · EVO · PLAN · Enviar/Send**; the tab strip scrolls horizontally on narrow screens). It **auto-collapses** when scrolling down (slide-up transition) to give more room to the text/data and returns when scrolling up or back near the top.
- **Bottom action bar** (mobile): stage-specific actions plus **Entrega / Handoff**, positioned above Obsidian's floating navbar using its real geometry (`--navbar-height`, `--navbar-bottom-offset`).
- **Focus mode** (default): daily actions only; less frequent actions appear after enabling **Modo avanzado / Advanced mode** in the menu.
- **Settings** hold the model, active template, UI language, limits, and integrations.

## Beds

A **bed** is one patient card with its own draft:

- name (`C1`, `UTI 2`, …) and optional patient label;
- pasted input text and attached study photos with dates;
- three result columns (Diagnosis, Evolution, Plan);
- processed signature (to detect changes since last run);
- optional per-bed template override;
- saved note reference.

Actions (in **Menú ▾ / Menu ▾**):

- **Basic**: Process pending, New day, Rename bed, Load example, Settings, Advanced mode.
- **Advanced**: Template for this bed, Move left/right, Process all again, Export all, Text limits, Clear bed, Delete bed.

Each chip shows a status dot: grey/empty, amber (pending or edited since processing), green (processed), red (over the configured limit). `+ Cama / + Bed` adds a new bed. The first bed cannot be deleted; at least one must remain.

## Input (Datos / Data)

- Patient/bed/service label (optional; updates the chip label).
- Main text area for pasted progress notes, lab reports, discharge summaries, etc. In the **Datos / Data** tab it is a compact boxed field under the **EVOLUCIONES PREVIAS / PREVIOUS EVOLUTIONS** heading, with a helper line (**Copiá y pegá acá los datos de las evoluciones previas o cargá los datos de las evoluciones previas / Copy and paste the previous evolution data here, or load the previous evolution data**), an empty-field placeholder with the same instruction, and a toolbar with **Pegar / Paste** (appends clipboard text; confirms with a notice), **Copiar / Copy**, and **Cargar ejemplo / Load example** (fills the active bed with the fictional demo case). The textarea has its own scroll (about 150 px tall on mobile) and does not grow without limit; only this field is boxed.
- Main action: **Procesar / Process** (desktop toolbar or mobile bottom bar).
- **Fotos · N / Photos · N** opens the gallery/file picker (not the camera). Each photo can get a study date. Photos are compressed locally before storage/upload.
- **Límites de texto / Text limits** (advanced): per-column unit (characters or words) and maximum; 0 = no limit. Changing limits updates counters immediately.
- Token estimate chip under the input (`≈ N input tokens (estimated) · % of context`) warns when near 82% of the model context or when the model cannot read images.
- No dedicated paste button: use the platform's native paste (long-press on mobile, Cmd/Ctrl+V on desktop). The command **Procesar texto del portapapeles / Process clipboard text** remains available from the command palette.

## Processing

### Process active bed

Sends the active bed's text, patient label, images, and template instructions to the selected provider. The pipeline:

1. Calls the model for structured JSON (Diagnosis, Evolution, Plan) using the active clinical template.
2. Normalizes/uppercases per column and column settings.
3. Applies **deterministic guardians**:
   - completeness checks (missing systems, systems with `SIN DATOS REGISTRADOS`, diagnosis without a plan item, empty sections, unreadable dates, `PENDIENTE` items);
   - grounding checks (numbers, dates, drugs, and diagnoses not found in the source text are flagged; ungrounded items can be removed deterministically).
4. Auto-shortens columns over their limit (one AI pass) if **Acortar automáticamente / Auto-shorten** is enabled.
5. Saves the note to the vault if **Guardar nota en el vault / Save note in vault** is on, and stores the draft in IndexedDB.

### Queue: pending / all again, stop

- **Procesar pendientes / Process pending** processes only beds whose text, patient label, or photos changed since their last processing.
- **Procesar todas de nuevo / Process all again** (advanced) reprocesses every bed with content.
- Progress bar + status text (`Processing C2: GÓMEZ, ANA (2/3)…`); **Detener / Stop** finishes the current bed, then stops and reports how many were processed.
- Status, progress, errors, and raw model output are outside the input area so they remain visible from any result tab on mobile.

## Results: DX · EVO · PLAN

- Each column has a title (configurable in Settings), a live counter (`count / limit unit · remaining/over`), an editable textarea, and a **Copiar / Copy** button (`Copiado ✓ / Copied ✓` persists until edited or reprocessed). On mobile the column wrapper and textarea have no borders/background cards and no inner scroll: text is embedded directly in the app and grows to its full length, so you read it with the single page scroll while the top and bottom bars collapse out of the way.
- On mobile only the active column is shown; the column header Copy button is hidden in favor of the bottom bar **Copiar / Copy**.
- **Acortar / Shorten** appears when any column exceeds its limit; it asks the model to shorten only the over-limit columns while keeping diagnoses, dates, abnormal values, drugs, and doses.
- **Recorrida / Ward round**: per-bed free-text notes for decisions made on the round (new medications, consultations, requested tests, etc.). Saved automatically in the bed draft (IndexedDB).
- **Pendientes / Pending**: per-bed tag-style checklist. Type an item and press **Agregar / Add** (or Enter); each tag has a square checkbox to toggle **done / not done** and a × to remove it, plus a done/total counter. Saved per bed in IndexedDB.
- **Included in the evolution (model rerun)**: each pane has an **Incluir en EVO ✓ / Oculto en EVO** button (`aria-pressed`). When included, the Recorrida text and only the **done** pendientes are sent to the AI as valid source data (inside `<recorrida_y_pendientes>`) on the next **Procesar / Process** or **Procesar pendientes**; the model reruns and updates **Diagnóstico, Evolución and PLAN together**, so the plain text under **Enviar / Send**, the saved `.md` note, and **Export all / Exportar todo** reflect the rerun. Editing the Recorrida, toggling a pending, or adding/removing one never calls the AI: it marks the bed **pending** and shows a local banner **“Evolución desactualizada… No se envió nada a la IA.”** with an **Actualizar con IA / Update with AI** button. The EVO is not rewritten live, and no tokens are spent until you press that button or run **Procesar / Procesar pendientes** yourself. Toggling off excludes that data from the AI source. Done pendientes are also added to the handoff **Planes** column under `- PENDIENTES REALIZADOS` (see [HANDOFF.md](HANDOFF.md)); the Recorrida is not added to Planes.
- **Enviar / Send** shows the review checklist (collapsible) and the plain-text editor (borderless, auto-growing, no inner scroll on mobile). Editing the plain text syncs back to the three columns and the patient label. The old full-screen **Expand** button was removed because the plain text now expands in place.
- **Enviar actions**: **Copiar todo / Copy all**, **Compartir / Share** (OS share sheet), **WhatsApp** (`wa.me`, with `–` bullets), **Correo / Email** (`mailto:`). The mobile bottom bar no longer includes WhatsApp/Email icons (removed); those actions stay in the plain-text toolbar and handoff actions. Texts over ~2,000 characters are never silently truncated: the plugin tries the share sheet or copies the text with a warning.

## Notes and drafts

- **Notes**: when enabled, processing writes `Evoluciones/YY-MM-DD <bed or patient>.md` containing the three columns, source text, template, model, and attachments under `Evoluciones/adjuntos/`. Later edits/shortening update the same note.
- **Drafts**: active/pending drafts (text, columns, patient label, photos) are stored in IndexedDB database `evolucion-ai` on the device, so closing Obsidian or Android killing the app does not lose work.
- **Nuevo día / New day**: copies the current columns into the input as a dated base (`--- EVOLUCIÓN PREVIA (DD/MM/AAAA) ---`), clears columns/photos, and leaves the cursor at the end to paste/dictate today's changes.
- **Limpiar cama / Clear bed**: clears text, patient label, columns, and photos of the active bed (confirmation dialog). **Borrar cama / Delete bed** removes the bed and its stored images.
- **Exportar todo / Export all** (advanced): view/copy/share/save all processed beds as one Markdown document (`Evoluciones/... Exportar todo.md`) or WhatsApp text.
- **Backup de camas / Beds backup** (Settings): export/import all beds with drafts, columns, and photos as JSON under `Evoluciones/Exportadas/`. Import asks for confirmation and replaces current beds.

## Mobile specifics

- Large touch targets: **44 px** for bed chips, menus, tabs, bottom-bar buttons, handoff actions/inputs/filter, bed name and **Ir → / Open →**; **40 px** in rotated fullscreen. The menu scrolls when taller than the viewport. Keyboard focus is always visible (`:focus-visible`), status uses `aria-live="polite"`, and `prefers-reduced-motion` removes slide/fade transitions.
- Sticky top block: bed chips + tabs in a single sticky container that collapses on scroll down and reappears on scroll up; no competing sticky headers. The handoff header/actions collapse on table scroll as well, with a floating **▾** restore button (see HANDOFF.md).
- Bottom bar sits above Obsidian's floating navbar using `--navbar-height` + `--navbar-bottom-offset`; content has matching bottom padding so nothing is hidden under the navbar.
- **Full-screen reading on scroll**: scrolling down collapses both the top block (beds/filter tabs) and the bottom action bar (slide/fade); scrolling up or returning near the top restores both. Collapse is guarded (`src/interaction.ts`): it pauses while an editable field has focus, requires real scrollable content, and uses hysteresis + a short cooldown so it does not flicker. No nested scroll areas: the whole panel/page scrolls with one finger.
- Empty result tabs show a guided empty state: **Procesar ahora / Process now** and **Ir a Datos / Go to Data**.
- Pixel 9 E2E project uses a 360×732 viewport (DPR 3, touch, mobile UA). See [DEVELOPMENT.md](DEVELOPMENT.md).

## Word, Markdown and sharing

- **Word (.docx)**: standard Office Open XML archive (not HTML renamed to `.doc`): A4 landscape, 8 mm margins, one sheet with auto-fit font (8.5 pt → 5 pt), repeated header row, borders, and saved under `Evoluciones/YY-MM-DD Entrega de guardia.docx`. Opens in Microsoft Word, LibreOffice, Google Docs, Pages, and WPS.
- **Nota (.md)**: `Evoluciones/YY-MM-DD Entrega de guardia.md` with YAML frontmatter and a Markdown table.
- **Copy / WhatsApp / Email**: plain text with `–` bullets; long WhatsApp texts use the safe fallback described above.
