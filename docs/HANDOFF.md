# Ward handoff (Entrega de guardia)

The handoff view turns every bed into one row of a continuous table for shift change.

## Columns

- **Cama / Bed** — editable bed name and a small **Ir → / Open →** button that opens that patient in the main panel.
- **Datos de afiliación / Affiliation data** — patient name and age, ID, admission date (FI) with days since admission, lines/devices (VVP, VVC, SVD, SNG) with dates and days.
- **Diagnósticos / Diagnoses**
- **Tratamiento / Treatment** — antibiotics with days, vasoactive drugs, oxygen, diuretics, etc.
- **Planes / Plans**

Cells are editable; edits save to the bed draft in IndexedDB (debounced). Grounded/empty values use `SIN DATOS / SIN DATOS REGISTRADOS` where applicable.

## Generating

If the AI provider fails (for example `503` *model is currently experiencing high demand*) or returns an empty handoff, the plugin shows the error in the status bar/notice and does **not** save an all-`SIN DATOS` row as a success. Any previously saved blank row is discarded on reload; the table falls back to local data (Diagnósticos from the Diagnóstico column, concise Planes from PLAN, plus `- PENDIENTES REALIZADOS`). **Nota / Word / Copiar** work with those visible fallback cells, and pressing **Generar** again (or switching model/provider) retries the AI.

- **Generar / Generate**: sends beds with content that have no handoff yet or whose source signature changed (text/columns/patient label). Already up-to-date rows are skipped and the status says so.
- **Regenerar todas / Regenerate all** (⋯ menu): forces regeneration of every bed with content, even if up to date.
- **Actualizar / Refresh** (↻): re-reads beds after editing them elsewhere.
- Generation uses a dedicated system prompt (`buildHandoffSystemPrompt` / `buildHandoffUserPrompt`) that instructs the model to use only data present in the pasted text and columns, format dates, compute device days, and never invent data; response parsing falls back to deterministic parsing/fallback rows where possible.
- While generating, status shows `Generando C1 (1/3)… / Generating C1 (1/3)…`; errors are collected per bed and reported with a count.

## Finding and navigating

- Search filters by bed name, patient, and **any edited cell text** (affiliation, diagnoses, treatment, plans).
- **Imerge → Open**: opens the patient in Evolución AI (selects the bed, shows EVO if it has columns, otherwise Data), closing fullscreen if active.
- Header shows date (`HOY 30/12/2026 / TODAY 30/12/2026`) and status chips: beds count, pending (`A GENERAR / TO GENERATE`), outdated (`DESACTUALIZADA / OUTDATED`), or `AL DÍA / UP TO DATE`.

## Table ergonomics

- Real `<table>` with `<colgroup>` shared by header and cells; headers and cells always align, even after resizing columns.
- **Drag** the header edge to resize a column; **double-tap** resets to automatic widths. Saved in Settings (`handoffColWidths`).
- **Font size** (7–24 px, default **12 px**) saved in Settings (`handoffFontSize`) and in the mobile ⋯ menu.
- **Planes is concise**: the **Planes** column lists only concrete next actions (what is going to be done: tests/procedures to request or pending, consultations, controls, disposition such as PASA A SALA), as up to 4 short bullet lines. It must **not** repeat diagnoses, antibiotics, doses, or treatments already in Tratamiento, and must not copy the full PLAN or EVO columns. The handoff AI prompt enforces this, the deterministic fallback (`concisePlanesFromPlan`) extracts only action clauses from the PLAN column, and `ensureConciseHandoffPlanes` guards the AI output: a too-long answer (> 4 bullets, > 420 chars, a line > 120 chars) or one that repeats a diagnosis falls back to the concise PLAN extraction.
- **Done pendientes in Planes**: the pendientes marked **done** in the **Pendientes** tab are appended deterministically to the **Planes** cell as `- PENDIENTES REALIZADOS` followed by `- ITEM` lines (uppercase). They are not sent to the handoff model; the managed block is replaced without duplication when the handoff reloads or is regenerated, and manual edits inside the block are respected. The **Incluir en EVO ✓ / Oculto en EVO** toggle in Pendientes also hides them from the handoff; undone pendientes and the Recorrida text are not added to Planes. `HandoffData.pendingBlock` tracks the managed suffix.
- Mobile vertical: columns keep a readable minimum width (~116 px) and the table scrolls horizontally; the Bed column is sticky left; the header row is sticky top.
- **Fullscreen (Ampliar / Fullscreen)** opens a fixed overlay across the viewport; **Girar / Rotate** rotates the sheet for landscape use on phones. During fullscreen, the container query is disabled on the root (`is-handoff-expanded`) so the wide layout is used and drag resizing follows the rotated axis. On phones, rotation is attempted via `screen.orientation.lock("landscape")` when available, with a manual rotate fallback.
- Touch targets: **44 px** in normal mobile mode, **40 px** in rotated fullscreen; header stacks into two rows on narrow screens (date/chips above, Back/Refresh/Fullscreen below), with a single action row: Search, Generate, Word, ⋯. The ⋯ menu scrolls if it exceeds the viewport.
- **Collapse on scroll**: scrolling the table down past ~24 px hides the header/title/chips and the action bar (`is-collapsed`), so the table uses the full height; scrolling up (or returning near the top) brings them back; a small floating **▾ / Show controls** button also restores the header when the table fits without scrolling. Collapse pauses while a cell/input has focus (typing with the keyboard open), needs real scrollable content (at least 40 px), and uses hysteresis + a 150 ms cooldown to avoid flicker near the threshold. Works in vertical and rotated fullscreen; opening/reloading the handoff resets to the expanded header. Before the first generation sent to a remote host, the remote-consent modal must be accepted (local/LAN hosts skip it). Status is announced with `aria-live="polite"`; transitions respect `prefers-reduced-motion`.

## Saving and exporting

- **Copiar / Copy** (⋯ on mobile): full plain text of the handoff, including all rows (not affected by search filter).
- **WhatsApp**: opens `wa.me` with `–` bullets; texts over ~2,000 characters are not sent to `wa.me` (URL truncation risk): the share sheet is tried if available, otherwise the text is copied with a warning.
- **Nota / Note**: saves `Evoluciones/YY-MM-DD Entrega de guardia.md` (YAML frontmatter + Markdown table); clicking the saved path opens the note.
- **Word**: saves a **standard `.docx`** (`Evoluciones/YY-MM-DD Entrega de guardia.docx`):
  - Office Open XML ZIP with `[Content_Types].xml`, `_rels/.rels`, `word/document.xml`, `word/styles.xml`, `word/_rels/document.xml.rels`, `docProps/core.xml`, `docProps/app.xml`;
  - A4 landscape page (16838 × 11906 twips), 8 mm margins (454 twips), fixed table grid (Cama 8%, affiliation 22%, diagnoses 22%, treatment 22%, plans 26%), borders, header row `tblHeader` repeated, `cantSplit` rows;
  - Auto-fit font size from 8.5 pt down to 5 pt to keep the handoff on one sheet;
  - Opens in Word, LibreOffice, Google Docs, Pages, WPS. The mockup additionally offers Preview / Download `.docx` / Open in tab / Copy HTML for environments that block downloads.
- **Saved file behavior**: exporting Word or Note overwrites the existing file for the same date/folder; the save path is shown in the status bar and a Notice. On mobile, Word offers the OS share sheet with the correct MIME type when not opened directly.

## Mockup demo

In the browser mockup (`mockup/panel.html`), the handoff opens as a fullscreen overlay with the same layout rules. Word opens a preview modal with **Descargar .docx / Download .docx**, **Abrir en pestaña / Open in tab**, and **Copiar HTML / Copy HTML**. Append `?lang=en` to the mockup URL for the English interface.
