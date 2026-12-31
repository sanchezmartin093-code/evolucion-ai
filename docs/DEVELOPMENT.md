# Development guide

## Requirements

- Node.js 22+ (CI uses Node 22)
- npm
- Obsidian 1.11.4+ for manual testing (desktop and mobile)
- Playwright Chromium for E2E (`npx playwright install chromium` or `--with-deps chromium` on Linux)

## Commands

```bash
npm install
npm run dev          # esbuild watch -> main.js
npm run typecheck    # tsc --noEmit
npm test             # Vitest unit tests (tests/**/*.test.ts)
npm run build        # typecheck + production bundle
npm run e2e          # Playwright (mockup + real styles.css fixtures; desktop + Pixel 9)
```

The plugin bundle has **zero runtime dependencies**; the only external import is `obsidian`. Dev dependencies: TypeScript, esbuild, Vitest, Playwright, `@types/node`.

## Architecture / module map

| Module | Responsibility |
| --- | --- |
| `src/main.ts` | Plugin lifecycle, views/ribbon/commands, settings load/save, SecretStorage key storage/migration, AI chat wiring, template lookup, note sync |
| `src/view.ts` | Main `ItemView`: beds, tabs, input, queue, results, mobile bar, menus, persisted UI state |
| `src/viewModals.ts` | Confirm, image preview, editable plain-text, bed-name, and export-all modals |
| `src/view.ts` + `src/viewModals.ts` import `src/i18n.ts` | Inline bilingual UI strings (`tr`/`tf`) |
| `src/handoffView.ts` | Handoff `ItemView`: table, columns, fullscreen/rotate, generation, exports |
| `src/settingsModel.ts` | Settings type, defaults, merge/sanitize, secret ids, storage payload (`settingsForStorage`), key helpers, template editor helpers |
| `src/settings.ts` | `PluginSettingTab` UI (onboarding, provider, models, tokens, templates, columns, backup) |
| `src/i18n.ts` | UI language resolution (`auto`/`es`/`en`), `tr`/`tf`, English dictionary |
| `src/ai.ts` | OpenAI-compatible HTTP client (`requestUrl`), endpoint security validation, model catalogs, quota, token metadata |
| `src/core.ts` | Pure domain logic: columns, limits, parsing, completeness checks, bed status, formatting, provider presets |
| `src/guardians.ts` | Deterministic guardians: grounding, cleaning, study routing, clinical days, dose checks |
| `src/pipeline.ts` | Orchestrates prompt → model → parse → normalize → guardians → auto-shorten |
| `src/prompt.ts` | Main clinical prompt builders and template/instruction assembly |
| `src/templates.ts`, `src/templateStore.ts` | Built-in templates, template parsing/serialization, vault template storage |
| `src/draft.ts` | IndexedDB bed drafts and images, backup export/import |
| `src/images.ts` | Image decoding/compression for upload |
| `src/notes.ts` | Vault notes, attachments, backup file writing, handoff `.md`/`.docx` saving |
| `src/handoff.ts` | Handoff prompts, parsing, text/Markdown, fallback rows, date/affiliation formatting, `.docx` XML builder |
| `src/docx.ts` | Dependency-free STORE ZIP writer (CRC32) for `.docx` |
| `src/examples.ts` | Synthetic example case (fictional data) |
| `src/uiUtils.ts` | Clipboard fallback, native share, WhatsApp SVG/length notice |
| `styles.css` | Single stylesheet: desktop first, `@container` mobile rules at the end |
| `mockup/` | Standalone browser demo + E2E target (`panel.html`, `app.js`, generated `i18n.js`); not bundled in `main.js` |
| `e2e/` | Playwright specs (`plugin.spec.ts`, `real-styles.spec.ts`) and real-styles fixtures |

### Data flow

1. `EvolucionView` collects DOM input → bed drafts (`IndexedDB`) via `draft.ts`.
2. `pipeline.ts` builds prompts (`prompt.ts`), calls `ai.ts` via `main.chatFn()`, parses output (`core.ts`), applies `guardians.ts`, optionally shortens.
3. `notes.ts` writes the Markdown note (if enabled) and keeps it in sync on edits.
4. `handoffView.ts` uses `handoff.ts` prompts/parsers and collects row data from DOM; `handoff.ts` builds `.docx`/Markdown/plain text.
5. `main.ts` persists settings (without keys) and owns SecretStorage access.

### State/storage conventions

- **Never store API keys in `data.json`**. `settingsForStorage()` removes `apiKey`/`providerKeys`; `main.loadSettings()` migrates legacy keys into `app.secretStorage` and removes them from `data.json`.
- UI preferences (`language`, `advancedMode`, `handoffFontSize` — default 12, `handoffColWidths`, `remoteConsentHost` — lowercase host accepted for remote clinical sends) live in settings, not `localStorage`.
- IndexedDB (`evolucion-ai`, version 2) stores drafts/images only; document the schema when changing. `BedRecord` includes optional `recorrida` (string), `pendientes` (`{ id, text, done }[]`), and `includeRecorrida` / `includePendientes` (undefined = true; toggles in the pane headers); old records are normalized on load and `isBedEmpty` accounts for both. Included Recorrida + done pendientes are **sent to the AI on rerun** (`buildEvoExtrasBlock` → `runPipelineSteps({ extras })`): `buildUserText` adds `<recorrida_y_pendientes>`, the system prompt requires updating DX/EVO/PLAN, and `sanitizeColumns` uses `input + extras` as allowed source. `processingSignature` / `isBedPending` include the extras block, so editing the Recorrida, toggling a pending, or changing the include flags marks the bed pending; **Procesar / Procesar pendientes** reruns the model (the mockup simulates this by appending the block to its fresh EVO on process, not live). The EVO is no longer rewritten live and there is no `evoExtras` field. `BedRecord.processedExtras` stores the extras block used by the last run: `View.updateStaleBanner()` compares it with `buildEvoExtrasBlock(bed)` and shows `.evolucion-stale` (“Evolución desactualizada… No se envió nada a la IA.”) with a `staleUpdateBtn` that calls `process()` explicitly; nothing invokes the AI from the edit/toggle handlers. The mockup mirrors this with `#staleBanner` / `#staleUpdateBtn`; E2E asserts the banner appears on edits, the EVO stays stale, and clicking **Actualizar con IA** reruns and hides it. Handoff AI prompt now demands very concise **Planes** (concrete next actions only, max 4 bullets; no diagnoses/treatments/doses); `concisePlanesFromPlan` is the deterministic fallback and `ensureConciseHandoffPlanes` rejects/pares overly long or diagnosis-repeating AI answers back to that fallback, and `buildDonePendingHandoffBlock` / `joinHandoffPlanes` / `syncHandoffPendingBlock` append done pendientes under `- PENDIENTES REALIZADOS`; `HandoffView.reload()` syncs existing rows and `onCellInput` tracks `pendingBlock`; `generateHandoff` appends the pending block after parsing. Unit tests cover core/prompt/pipeline/handoff helpers and the mockup bridge; E2E covers reprocess-required behavior, toggles, stale banner, and concise Planes in the mockup.
- No Node/Electron APIs in `src/`; no telemetry/eval/dynamic code loading.

## Testing

- **Vitest** pure logic tests in `tests/`: `core`, `ai`, `pipeline`, `guardians`, `handoff` (includes docx/ZIP/XML checks), `notes`, `templates`, `settingsModel`/settings helpers, `i18n` (language resolution + all `tr`/`tf` keys present), `interaction` (`ScrollCollapseController` hysteresis/cooldown/focus guard, editable detection, auto-grow helpers).
- **View modules**: `src/extrasPanel.ts` owns the **Recorrida** / **Pendientes** panes and their pure helpers (`isExtrasStale`, pending add/toggle/remove, DOM rendering, include toggles); `src/handoffTable.ts` owns handoff columns/row helpers (`handoffRowData`, `handoffIsOutdated`, `syncHandoffPendingInBed`, `handoffPendingBlockFor`); `src/bedState.ts` centralizes derived processing state (`markBedProcessed`, `resetBedProcessing`, `isProcessedStale`, `bedProcessingSignature`); `src/viewMenus.ts` builds the consolidated main menu through a `MainMenuHost` interface; `src/limitsPanel.ts` owns the per-column text-limit editor (`LimitsPanel`, reset, settings sync, `openAndScroll`); `src/viewSections.ts` builds the sticky beds/navigation header, the feedback/status block, the EVOLUCIONES PREVIAS/patient/boxed input DOM, the output area and the mobile bottom bar (`buildBedsNavSection`, `buildFeedbackSection`, `buildPrevInputSection`, `buildOutputSection`, `buildMobileBarSection`) so `onOpen` only wires refs and listeners; `src/plainText.ts` owns the plain-text composition/sync/copy/share/WhatsApp/mail controller (`PlainTextController`, `PlainTextHost`); `src/handoffRows.ts` renders the editable handoff rows (`renderHandoffRows`, `RowRefs`, `resizeArea`) and `src/viewMenus.ts` also builds the template picker (`fillTemplateMenu`); `src/handoffLayout.ts` owns fullscreen/rotate state (`HandoffLayoutController`, `HandoffLayoutHost`: `toggleFullscreen`, `toggleRotate`, `handleResize`, `handleFullscreenChange`, `exitQuietly`) and the handoff view only wires button/window events to it; Mobile docs/chrome: the bottom navbar reserve falls back to `--navbar-height: 92px` + `--navbar-bottom-offset: safe-area + 8px` under `@media (max-width: 760px)` (and `body.is-mobile`/`.is-mobile`/`.is-phone`), so the plugin's bottom bar stays above Obsidian's floating navbar even when Obsidian does not expose those variables/classes. In the handoff view, `updateViewportLayout()` detects the mobile keyboard (visualViewport shrink while editing a cell), toggles `.is-keyboard-open` (drops the bottom navbar reserve via CSS) and sets an explicit shell height from the visible viewport so the table never collapses behind the keyboard; it is called on focusin/focusout, window/visualViewport resize+scroll, reload and layout changes, and clears inline height in fullscreen/wide layouts.

`src/handoffDom.ts` builds the entire handoff chrome/table shell (`buildHandoffDom`, `FONT_SIZES`, `FONT_SIZE_DEFAULT`, `HandoffDomRefs`) so `HandoffView.build()` only assigns refs, loads column widths and registers events. `EvolucionView`/`HandoffView` should delegate to these modules instead of re-adding that logic inline. Keep `extrasPanel`'s host contract (`activeBed`, `extrasChanged`) so edits remain local and never call the AI.
- **Tabs/stages**: `Stage = "cargar" | "resultado" | "recorrida" | "pendientes"` and `NavTab` adds `recorrida`/`pendientes`. On mobile each stage shows only its pane (`.evolucion-extra` panes are stage-gated); on desktop the `.evolucion-extra` grid is always visible below the results. The **Datos** input lives in `.evolucion-prev-box` and is intentionally a fixed-height inner-scroll box; columns/plain text stay auto-growing and borderless (do not remove the input from `autosizeFields` without reading `e2e/plugin.spec.ts`).
- **Mockup shared logic**: `src/mockupShared.ts` re-exports the pure helpers used by both the plugin and the mockup (`buildEvoExtrasBlock`, `appendEvoExtras`, `processingSignature`, `concisePlanesFromPlan`, `ensureConciseHandoffPlanes`, `buildDonePendingHandoffBlock`, `joinHandoffPlanes`). `npm run build` compiles it with esbuild to `mockup/shared.js` (`window.EvolucionShared`); `mockup/panel.html` loads `shared.js` before `i18n.js`/`app.js`, and `app.js` delegates to it (do not reintroduce copied logic in the mockup). `tests/mockupShared.test.ts` covers the bridge/localized headings.
- **Real Obsidian smoke (optional)**: `npm run smoke:obsidian` (`scripts/obsidian-smoke.mjs`, needs `npm run build` and a local Obsidian; optional `OBSIDIAN_BIN`, `OBSIDIAN_SMOKE_PORT`). It creates an isolated temp `--user-data-dir` and synthetic vault, copies `main.js`/`manifest.json`/`styles.css`, launches Obsidian with `--remote-debugging-port`, connects with Playwright CDP, enables the plugin if needed, checks commands/views/settings tab, opens the view and verifies DOM (`#prevBox` equivalent, 3 columns, 7 nav tabs, Recorrida/Pendientes panes, stale banner), then kills the child and deletes the temp dir. It never touches the user's real vault. Run it locally before release and paste the result in the release notes/PR; CI has no Obsidian binary.
- **Plugin lifecycle smoke (CI)**: `tests/pluginLifecycle.test.ts` boots `EvolucionPlugin.onload()` with the expanded `tests/stubs/obsidian.ts` (records registered views/commands/ribbon icons/settings tab, in-memory data, SecretStorage map): asserts settings defaults, legacy key migration to SecretStorage without keys in `data.json`, local/remembered remote-consent paths and clean `onunload`. It tests the Obsidian API contract, not the Obsidian binary; use [OBSIDIAN-SMOKE.md](OBSIDIAN-SMOKE.md) as the manual real-app checklist before releases touching wiring/storage/settings.
- **Playwright**:
  - `e2e/plugin.spec.ts`: mockup UI tests on desktop 1440×900 and Pixel 9 360×732: load, process, tabs, plain text sync, copy, beds, new day, pending/export, limits, shorten, no key, share, stop queue, handoff (alignment, fullscreen/rotate, compact menus, filter, columns, .docx, WhatsApp length fallbacks), Pixel 9 touch/overlap audits, previous-evolutions box copy/paste, Recorrida/Pendientes per-bed behavior, model-rerun requirement (pending until reprocess), EVO/plain-text updates after reprocess, concise handoff Planes with done pendientes, include/hide toggles, English UI (`?lang=en`).
  - `e2e/real-styles.spec.ts` + fixtures: loads the real `styles.css` at 1440×900 and Pixel 9, dark/light, asserts sticky topbar, navbar reserve, touch sizes (≥44 px, 40 px rotated), visible keyboard focus ring, WCAG AA text contrast in dark/light, `aria-live` status, no horizontal overflow, handoff mobile layout and fullscreen container release.
- Run `npm run typecheck && npm test && npm run build && npm run e2e` before a PR (CI runs the same).

## Internationalization (i18n)

- Source strings are Spanish (`tr("Procesar")`, `tf("…{count}…", {count})`). The English dictionary lives in `src/i18n.ts`; `tests/i18n.test.ts` fails if any `tr`/`tf` key in `src` lacks an English entry.
- To add a string: wrap it with `tr`/`tf` and add the English entry (Spanish key → English). Use `tf` placeholders `{name}` and pass values; never interpolate translated fragments manually.
- Settings has a language selector (`auto` detects Obsidian via `getLanguage()`, plus `es`/`en`). The plugin calls `applyLanguage()` on load and on settings changes; the settings tab re-renders immediately. Existing panels keep labels until reopened (a Notice explains this).
- `mockup/i18n.js` is generated from `src/i18n.ts` (dictionary + DOM text/attribute translation + language toggle) and loaded before `mockup/app.js`; append `?lang=en` or use the menu toggle. When updating the dictionary, regenerate `mockup/i18n.js` from `src/i18n.ts` (the EN map is embedded; keep the helper code intact).
- The mockup's static DOM translation walks text nodes/attributes at load; dynamic strings use `T(...)`/`TF(...)` in `app.js`.

## CSS / UI conventions

- Scroll-collapse behaviors: both views use the pure `ScrollCollapseController` from `src/interaction.ts` (hysteresis, cooldown, `minScrollable`, and a focus/keyboard guard). The main panel listens to scroll on the Obsidian `.view-content` host and toggles `.is-topbar-collapsed` on the shell (slides the sticky topbar up and the sticky bottom mobile bar down), expanding when an editable field receives focus or the viewport resizes; the handoff view listens to `.evolucion-handoff-scroll` and toggles `.is-collapsed` (hides bar/status, floating restore button, focus-in-cell pause). Mockup parity lives in `mockup/app.js` (`makeCollapseController`, `isEditableElement`). E2E covers typing-pause, resume after blur, focus ring, reduced motion and aria roles.
- Mobile reading mode (`@container`): `.evolucion-input`, `.evolucion-col` (wrapper), `.evolucion-col-text`, `.evolucion-plain-text` are borderless/transparent and auto-sized by JS (`autosizeField`/`scheduleAutosize` in `src/view.ts` and `mockup/app.js`) so there is **no inner scroll**: the whole page scrolls. Keep this in sync when touching those fields; E2E checks computed border/background/overflow and `scrollHeight <= clientHeight`.
- `styles.css` is organized: base/desktop (`@container` mobile block at the end). Mobile rules should target the container width (`@container (max-width: 760px)`) where possible; `body.is-mobile` rules handle Obsidian navbar geometry (`--navbar-height` / `--navbar-bottom-offset`) and such variables must be declared outside `@container` on `.evolucion-root` (an element cannot query its own container).
- Touch targets ≥ **44 px** in standard mobile mode and ≥ **40 px** in rotated fullscreen; test at Pixel 9 360×732. Add `:focus-visible` outlines and include new motion in the `prefers-reduced-motion` block. Status/error elements use `role="status" aria-live="polite"`; progress uses `role="progressbar"` with updated `aria-valuenow`.
- `src/i18n.ts` strings must stay in sync with mockup translations for coherent demos; regenerate `mockup/i18n.js` from the EN map after editing the dictionary.
- **Remote consent**: `remoteConsentHost(baseUrl)` in `src/ai.ts` returns the lowercase host for remote HTTPS endpoints and `""` for local/LAN/empty. `View`/`HandoffView` call `ensureRemoteConsent()` (from `main.ts`, using `RemoteConsentModal`) before any clinical send; acceptance is stored in `settings.remoteConsentHost`.

## Releasing

1. Update `manifest.json`, `package.json`, `package-lock.json`, `versions.json` (`"x.y.z": "<minAppVersion>"`), `CHANGELOG.md`, README version references. `manifest.json` description ≤ 250 chars ending with a period; `version` must be `x.y.z`.
2. Run all checks; commit.
3. Tag `x.y.z` (no `v` prefix) and push the tag. The release workflow verifies tag == manifest.version == versions.json entry, runs tests/build, generates artifact attestations, and creates a **draft** GitHub release with `main.js`, `manifest.json`, `styles.css`.
4. Review and publish the draft release. Obsidian installs from that release.

## Manual QA checklist (Obsidian real app)

Because mockup/fixture tests can't cover the Obsidian runtime, before each public release verify on latest stable Obsidian (desktop + Android + iOS if available):

- [ ] Plugin loads/updates; SecretStorage key saves, persists across restart, and legacy `data.json` keys migrate and disappear.
- [ ] Settings language switch (auto/es/en), reopen views, labels, notices.
- [ ] Provider connection test; process text and images; Ollama LAN.
- [ ] Clipboard read command, copy/share buttons, WhatsApp/mailto, OS share sheet (mobile), Word open/share.
- [ ] Vault note writing, `.docx` opens in Word/LibreOffice/mobile viewer, attachments, backup export/import.
- [ ] Sync conflict/update behavior; large vault; dark/light themes; rotation/fullscreen handoff on a phone.
- [ ] No patient data/API keys in logs, console, or crash reports.
