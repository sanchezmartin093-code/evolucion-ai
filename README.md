# Evolucion AI

> Evolución AI — Obsidian plugin

**Evolución AI** turns pasted clinical progress notes and photos of lab results into three copy-ready columns — **Diagnosis**, **Evolution**, and **Plan** — and builds a ward-handoff table you can export to a standard Word `.docx`.

Designed mobile-first for busy clinical rounds: one panel per bed, queue processing, persistent drafts, and a handoff view with an editable table.

> **Clinical documentation aid.** The output is a draft: always review it against the source before copying it into the medical record. This plugin is **not a medical device**, is not certified, and does not by itself make you HIPAA/GDPR compliant. AI can make mistakes — verify numbers, dates, drugs, and doses.

## Features

- **Structured notes from raw text/photos**: consolidates pasted notes chronologically into Diagnosis, Evolution, and Plan, in uppercase Spanish medical style with configurable per-column character/word limits.
- **Clinical templates**: built-in templates (Clínica Médica — Formato Martín, Clínica Clásica, UTI, Cirugía, Guardia SOAP) plus your own templates stored as Markdown notes in your vault. Per-bed template override.
- **Beds (pestañas)**: one draft per patient/bed with text, patient label, columns, and pending photos. Add, rename, reorder, clear, delete, or start a **New day** carrying the previous evolution as context.
- **Queue**: **Process pending** (only beds changed since last run) or, in advanced mode, **Process all again**, with progress, **Stop**, and per-bed status.
- **Guardians**: deterministic checks for completeness, study routing, grounding (flags/removes data not supported by the pasted text), daily doses, and clinical days.
- **Inline review mode**: highlights ungrounded drugs/dates/numbers/diagnoses inside each textarea and confirms before copy/share when unsupported data is present.
- **Per-bed history & undo**: version history with line diff (AI-generated changes marked), restore/undo without duplicates, persisted in JSON backups.
- **Guided onboarding**: a 3-step guide (provider/connection → example → first note) shown on first run; progress saved in settings.
- **Cost estimate**: estimated request cost before processing (configurable per-model prices; local Ollama = free), plus a handoff cost chip and daily token-budget warning.
- **Desktop shortcuts & polish**: `Ctrl/Cmd+Enter`, `Alt+N/E/R/Z`; **Guardando… / Guardado ✓** indicator; double-click/tap to rename a bed; drag bed tabs to reorder.
- **Multi-provider AI**: Google Gemini, OpenAI, OpenRouter, local Ollama (e.g. MedGemma), or any OpenAI-compatible endpoint. Each provider keeps its own URL, model, and API key.
- **Handoff view (Entrega de guardia)**: continuous table (one row per bed, columns: Bed · Affiliation data · Diagnoses · Treatment · Plans), editable cells, **Generate** missing/outdated rows, **Regenerate all**, search across all cells, **Ir →** to open a bed, and export to **Word `.docx`** (standard Office Open XML, A4 landscape, 8 mm margins, auto-fit to one sheet), Markdown note, clipboard, WhatsApp, or email.
- **Previous evolutions box**: the **Datos / Data** tab has a compact boxed field under **EVOLUCIONES PREVIAS / PREVIOUS EVOLUTIONS** with **Pegar / Paste**, **Copiar / Copy**, and **Cargar ejemplo / Load example** buttons; the textarea has its own scroll instead of growing without limit. Only this field is boxed. Result columns and plain text remain **borderless integrated text** (no nested boxes or inner scrolling): they auto-grow with the content and the whole view scrolls with one finger. Above the box an instruction and an empty-field placeholder make the next step clear.
- **Recorrida (ward round) and Pendientes tabs**: per-bed notes for decisions made on the round (new medications, consultations, requested tests, etc.), and a per-bed tag-style pending list where each item has a square checkbox to mark it **done / not done**, plus a remove button. Both are saved automatically per bed in local drafts (IndexedDB). Each pane has an **Incluir en EVO ✓ / Oculto en EVO** toggle: when included, the Recorrida text and only the **done** pendientes are sent to the AI as valid source data on the next **Procesar / Process** (or **Procesar pendientes**), so the model **reruns and updates Diagnóstico, Evolución and PLAN together**; the resulting plain text, saved note, and **Export all** reflect the rerun. Editing the Recorrida, toggling a pending, adding or removing one **never calls the AI automatically**: the bed is marked pending and a local banner says **“Evolución desactualizada por cambios en recorrida o pendientes. No se envió nada a la IA.”** with an explicit **Actualizar con IA / Update with AI** button. Nothing is sent (no token cost) until you press that button or **Procesar / Procesar pendientes** yourself. **Done pending items also appear in the handoff's Planes column** under `- PENDIENTES REALIZADOS` (hidden by the Pendientes toggle; synced when the handoff reloads or is generated). On mobile they are two extra tabs (the tab strip scrolls horizontally if needed); on desktop both panels are visible below the results.
- **Copy-ready outputs**: per-column copy, editable plain text, and Export all; the old full-screen expand button was removed because the plain text expands in place. WhatsApp, Email, and Share remain in the plain-text toolbar and handoff actions; there is no mobile bottom bar (actions live in the single-row toolbar).
- **Auto-saved notes**: every processed bed can be saved as `Evoluciones/YY-MM-DD <bed/patient>.md` and kept in sync when you edit or shorten columns.
- **Local drafts**: pending text/photos live in IndexedDB on the device; notes and exports live in your vault.
- **Mobile-first UI**: sticky top block with beds + tabs, **Nuevo día** and **Menú ▾**, a **single-row toolbar** (no bottom bar), and the handoff sheet collapses its header/actions while scrolling down so you can read text/table full-screen; **44 px touch targets** (40 px in rotated fullscreen), Pixel 9-size layout, fullscreen/rotated handoff sheet. The handoff header and action bar also collapse on scroll to maximize table space. Collapse is guarded: it pauses while you type in a field (keyboard open), uses hysteresis + a short cooldown so it does not flicker near the threshold, and requires real scrollable content; the floating **▾** restore button (or scrolling up) brings controls back.
- **Accessibility**: keyboard focus is always visible (`:focus-visible` ring), status/errors are announced (`role="status"`, `aria-live="polite"`), progress is exposed as a progressbar with `aria-valuenow`, and `prefers-reduced-motion` disables slide/fade transitions. Text contrast in dark and light themes is checked against WCAG AA in E2E fixtures.
- **Privacy mode at a glance**: Settings starts with a privacy choice (**Usar nube** vs **Usar Ollama local**); the first time you send clinical data to a remote host, a consent modal names that host and asks for confirmation (remembered per host in `remoteConsentHost`). Local/LAN endpoints never ask.
- **Focus mode**: a single **Menú ▾** with daily actions; less frequent actions live under **Advanced mode**. Model and active template live in **Settings → Evolución AI**.
- **Demo case**: load a fictional example (`Cargar ejemplo`) to try the workflow without real patient data.
- **Bilingual interface**: UI in **Spanish or English** (Settings → Evolución AI → Idioma / Language; Automatic follows Obsidian, plus explicit Español/English). Clinical output language follows the active template/source text (built-in templates produce Spanish clinical notes). Mockup demo supports `?lang=en`.

## Install

Requires **Obsidian 1.11.4 or newer** (desktop and mobile) because API keys are stored in Obsidian SecretStorage.

- **Community plugins**: once published, search for **Evolución AI** in *Settings → Community plugins → Browse*.
- **BRAT**: add the repository `sanchezmartin093-code/evolucion-ai` as a beta plugin.
- **Manual**: download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release and copy them into `<vault>/.obsidian/plugins/evolucion-ai/`.

## Quick start

1. Open **Settings → Evolución AI**.
2. Choose a **Provider** (GitHub preset or custom), paste your API key (stored in Obsidian SecretStorage), pick a model, and click **Probar conexión**.
   - For full privacy/offline use, choose **Ollama local** (`http://localhost:11434/v1` or your LAN host) — no API key needed.
3. Open the panel from the ribbon (stethoscope) or command **Abrir Evolución AI**.
4. Optional: click **Cargar ejemplo** to load a fictional patient.
5. Select the **Datos** tab, paste the notes into the previous-evolutions box using **Pegar** or the keyboard, add photos with **Cargar desde Google Fotos o galería**, then tap **Procesar**. Use **Recorrida** for round decisions and **Pendientes** for a tag-style checklist, per bed.
6. Review **DX**, **EVO**, and **PLAN**; adjust limits, shorten, edit, copy, or share.
7. For the ward list, open **Entrega de guardia**, tap **Generar**, review/edit the table, then use **Word** (`.docx`), **Nota** (`.md`), **Copiar**, **WhatsApp**, or **Email**.

### Providers

| Provider | Base URL | API key |
| --- | --- | --- |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | required (Google AI Studio) |
| OpenAI | `https://api.openai.com/v1` | required |
| OpenRouter | `https://openrouter.ai/api/v1` | required |
| Ollama local | `http://localhost:11434/v1` | not needed |
| Custom | any `https://` endpoint (HTTP only for localhost/LAN) | depends |

## Privacy, network use and data storage

- **No telemetry, no ads, no analytics, no plugin-owned accounts or servers.**
- **Network use (disclosed):** when you process notes, generate a handoff, test a connection, or refresh models, the text and images you provide are sent to the provider you configured (Google Gemini, OpenAI, OpenRouter, a local Ollama server, or a custom endpoint). Remote endpoints must use **HTTPS**; plain HTTP is only accepted for localhost, Ollama on your LAN, or private LAN addresses. Before the first clinical send to a remote host (processing, handoff generation, shortening), the plugin shows a consent modal naming that host; acceptance is stored per host (`remoteConsentHost`) and local/LAN hosts are never asked. Check your provider's terms, retention, and training policies before sending patient data.
- **API keys:** stored in **Obsidian SecretStorage** (not in `data.json`, therefore not synchronized by Obsidian Sync). Legacy keys found in old `data.json` files are migrated and removed from that file on load.
- **Local data:** processed notes and exports in your vault (`Evoluciones/` by default, including `.docx`, `.md`, and JSON backups); pending drafts and images in browser IndexedDB on the device; preferences/settings in `data.json`; API keys only in SecretStorage.
- **Clipboard:** reading happens only through the command **Procesar texto del portapapeles**; writing happens when you tap **Copiar** / **Copiar todo**. **WhatsApp** and **Email** open `wa.me` / `mailto:` links in your browser or apps.
- **Sensitive data:** the plugin is a documentation aid, not a certified EHR. Do not send identifiable patient data to third-party AI services unless your institution allows it. For sensitive data, use a local Ollama model or an approved endpoint, and follow your institution's privacy/retention rules. Do not include patient data or API keys in bug reports.
- Full details: [PRIVACY.md](PRIVACY.md) · [SECURITY.md](SECURITY.md).

## Entrega de guardia (handoff)

- **One row per bed**, five columns; real HTML table with shared column widths so headers and cells align.
- **Editable** cells and bed names; **Generate** fills missing/outdated rows; **Regenerar todas** forces all rows.
- **Search** filters by bed, patient, and any edited cell text.
- **Planes is concise**: the handoff Planes column lists only concrete next actions (tests/procedures to request, consultations, controls, disposition) — it does not repeat diagnoses, antibiotics, doses, or treatments. A deterministic guard (`ensureConciseHandoffPlanes`) keeps a short AI answer (max 4 bullets, no long lines or repeated diagnoses) and otherwise falls back to extracting only action clauses from the PLAN column; done pendientes are a short `- PENDIENTES REALIZADOS` block at the end.
- **Word `.docx`**: a real Office Open XML archive (not renamed HTML), A4 landscape, 8 mm margins, table header repeated, auto-fitting font size (8.5 pt down to 5 pt) to stay on one sheet. Opens in Word, LibreOffice, Google Docs, Pages, and WPS. In the mockup, Word opens a preview with **Descargar .docx**, **Abrir en pestaña**, and **Copiar HTML** for environments that block downloads.
- **Nota**: saves `Evoluciones/YY-MM-DD Entrega de guardia.md` (frontmatter + Markdown table).
- **Copiar / WhatsApp / Email**: plain text with `–` bullets; text over ~2,000 characters is copied/shared with a warning instead of truncating a `wa.me` URL.
- **Mobile**: two-row header on narrow screens (date/status; Back, Refresh, Fullscreen), readable ~116 px columns with horizontal scroll and sticky Bed column; **Ampliar/Girar** uses the real viewport and disables the container query while fullscreen. Scrolling the table down collapses the handoff header and action bar so more rows are visible; scrolling up, returning to the top, or tapping the floating **▾** restore button brings them back. Like the main panel, collapse pauses while a cell is focused for typing, needs actual scrollable content, and uses hysteresis/cooldown instead of a single threshold.
- **Font size**: handoff table font defaults to **12 px** (selectable 7–24 px; the setting is saved).

## Data, backup and deletion

- Notes and exports are plain files in your vault; delete them like any note.
- Drafts/photos for beds live in IndexedDB (`evolucion-ai` (IndexedDB)); **Limpiar cama** clears a bed draft, **Borrar cama** deletes the bed and its images. Clearing your browser/app data removes drafts.
- Settings → **Backup de camas** can export/import all beds (text, columns, photos) as JSON into `Evoluciones/Exportadas/`. Treat backups as sensitive clinical data.
- API keys are stored in SecretStorage; deleting a key in Settings overwrites it with an empty value. Removing the plugin does not automatically delete files in your vault.

## Development

```bash
npm install
npm run dev          # esbuild watch
npm run typecheck    # tsc --noEmit
npm test             # Vitest unit tests
npm run build        # typecheck + production bundle (main.js)
npx playwright install chromium
npm run e2e          # Playwright E2E (mockup + real styles.css fixtures, desktop + Pixel 9)
```

- Zero runtime dependencies; the only external import is `obsidian`. Dev dependencies: TypeScript, esbuild, Vitest, Playwright.
- Source layout:
  - `src/main.ts` — plugin lifecycle, commands, settings, SecretStorage (keys/migration), language application, chat wiring.
  - `src/view.ts` — main `ItemView` (beds, tabs, editors, queue, history, review mode, shortcuts, menus).
  - `src/extrasPanel.ts` — **Recorrida** / **Pendientes** panes (per-bed notes, tags, include toggles, stale check); extracted from the main view.
  - `src/bedState.ts` — derived processing state helpers (`markBedProcessed`, `resetBedProcessing`, `isProcessedStale`, `bedProcessingSignature`).
  - `src/viewMenus.ts` — consolidated **Menú ▾** and template picker builder (focus/advanced mode + global/bed template menu, callbacks via host interfaces).
  - `src/limitsPanel.ts` — per-column text-limit editor (advanced mode; inputs, reset, settings sync), extracted from the main view.
  - `src/viewSections.ts` — DOM builders for the sticky beds/navigation header, the feedback/status block, the **EVOLUCIONES PREVIAS** heading/patient/boxed input section, the output area (empty state, result columns with review mirrors, review/history tools, checklist, plain-text block) — `buildBedsNavSection`, `buildFeedbackSection`, `buildPrevInputSection`, `buildOutputSection`.
  - `src/history.ts` / `src/pricing.ts` / `src/onboarding.ts` — column version history + line diff, cost estimation/price table, and the 3-step onboarding modal.
  - `src/plainText.ts` — plain-text controller (`PlainTextController`): builds the complete text, two-way sync with columns/patient, copy/share/WhatsApp/mail actions and share-button visibility.
  - `src/handoffTable.ts` — handoff table helpers (columns, content/outdated checks, fallback row, done-pendientes sync); used by the handoff view.
  - `src/handoffLayout.ts` — handoff fullscreen/rotate state machine (browser fullscreen fallback, orientation lock, auto-unrotate on landscape, restore on fullscreen exit), extracted from the handoff view.
  - `src/handoffDom.ts` — handoff DOM builder (`buildHandoffDom`: header, actions, ⋯ menu, font select, status, sticky restore button, table/thead/colgroup/tbody shell) and button/font helpers.
  - `src/handoffRows.ts` — handoff row renderer (`renderHandoffRows`: per-bed name input, Ir →, 4 editable cells, empty row) and cell auto-resize helper.
  - `src/viewModals.ts` — confirm/image/bed-name/export modals and the remote-host consent modal.
  - `src/draft.ts` — IndexedDB bed drafts, now including per-bed `recorrida` notes and `pendientes` tags (checked/unchecked).
  - `src/mockupShared.ts` — pure helpers shared with the mockup; `npm run build` compiles them to `mockup/shared.js` (so the demo/E2E uses the same recorrida/pendientes/Planes logic as the plugin instead of a copy).
  - `src/interaction.ts` — pure helpers for scroll-collapse hysteresis/cooldown, editable-focus detection, narrow-panel check, and textarea auto-grow (unit-tested).
  - `src/handoffView.ts` — handoff `ItemView`.
  - `src/settingsModel.ts` — settings types, defaults, merge/sanitize, secret IDs, storage payload, key helpers.
  - `src/settings.ts` — settings tab UI.
  - `src/i18n.ts` — Spanish/English UI dictionary and `tr`/`tf` helpers.
  - `src/ai.ts` — OpenAI-compatible client, Gemini/OpenRouter catalogs, endpoint validation.
  - `src/core.ts`, `templates.ts`, `templateStore.ts`, `prompt.ts`, `pipeline.ts`, `guardians.ts`, `draft.ts`, `images.ts`, `notes.ts`, `handoff.ts`, `docx.ts`, `examples.ts`, `uiUtils.ts`.
- Tests: `tests/*.test.ts` (Vitest, including `pluginLifecycle.test.ts` — plugin `onload`/commands/views/SecretStorage migration against the Obsidian API contract — and pure tests for `extrasPanel`/`handoffTable`) and `e2e/*.spec.ts` + fixtures (Playwright: desktop 1440×900, mobile Pixel 9 360×732; includes English UI check via `?lang=en`). Real Obsidian smoke (optional, needs Obsidian installed): `npm run build && npm run smoke:obsidian` launches an isolated Obsidian instance (own `--user-data-dir` + temporary synthetic vault), loads the built plugin, checks commands/views/DOM over CDP and cleans up. Manual real-app checklist: [docs/OBSIDIAN-SMOKE.md](docs/OBSIDIAN-SMOKE.md).
- See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a PR; never use real patient data in tests, screenshots, or issues.
- Release: update `manifest.json`, `package.json`, `package-lock.json`, `versions.json`, README, `CHANGELOG.md`; build; commit; tag `x.y.z` (matches manifest); push tag. The release workflow validates the tag, runs unit tests and build, creates artifact attestations, and creates a draft GitHub release with `main.js`, `manifest.json`, `styles.css`.

## Mockup

`mockup/panel.html` + `mockup/app.js` is a standalone interactive demo for UI iteration and E2E tests (not shipped in the plugin bundle). Serve `mockup/` statically and open `panel.html`.

## Docs

English guides:

- [Getting started](docs/GETTING-STARTED.md) — install, language, providers, Ollama, example case, first workflow
- [Daily workflow](docs/WORKFLOW.md) — beds, input, processing, results, notes/drafts, backups, mobile, exports
- [Clinical templates](docs/TEMPLATES.md) — built-in/custom templates, study routing, guardians
- [Providers and models](docs/PROVIDERS.md) — presets, model lists, Ollama local/LAN, endpoint security, errors
- [Ward handoff](docs/HANDOFF.md) — table columns, generation, navigation, ergonomics, `.docx`/`.md`/sharing
- [Data and privacy](docs/DATA-AND-PRIVACY.md) — storage map, network actions, clinical-use checklist, deletion
- [Troubleshooting & FAQ](docs/TROUBLESHOOTING.md) · [FAQ](docs/FAQ.md)
- [Development guide](docs/DEVELOPMENT.md) — architecture, module map, testing, i18n, CSS conventions, release, manual QA
- [PRIVACY.md](PRIVACY.md) · [SECURITY.md](SECURITY.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [CHANGELOG.md](CHANGELOG.md)
- [README.es.md](README.es.md) — documentación detallada en español

## License

MIT © 2026 Martin Sanchez. See [LICENSE](LICENSE).
