# Obsidian smoke checklist (real app)

The automated suite runs pure logic (Vitest), the mockup with real `styles.css` fixtures (Playwright) and a **plugin lifecycle smoke test** against the Obsidian API contract (`tests/pluginLifecycle.test.ts` with `tests/stubs/obsidian.ts`): `onload` registers both views, the three commands, ribbon icons and settings tab; settings load and legacy API-key migration to SecretStorage never persist keys in `data.json`. It does not launch the Obsidian binary in CI.

Run this short manual checklist in a real vault before a release when touching plugin wiring, storage, credentials or settings UI (use fictional data only):

1. Install `main.js`, `manifest.json`, `styles.css` (and `versions.json` via release) in a test vault; enable the plugin. No console errors.
2. Open **Settings → Evolución AI**: change provider/model/language; confirm the language notice and that Settings starts with **Modo de privacidad**. Reload Obsidian: settings persist, API key field is populated from SecretStorage and `data.json` contains no `apiKey`/`providerKeys`.
3. Optional migration: put a legacy `apiKey` in `data.json`, reload: key moves to SecretStorage and is removed from `data.json`.
4. Open **Evolución AI** from ribbon and command; add a bed, paste synthetic text in the **EVOLUCIONES PREVIAS** box, use **Pegar/Copiar/Cargar ejemplo**, process (or load example). Confirm status/progress, DX/EVO/PLAN tabs, counters and save-note behavior.
5. Write **Recorrida** and add/complete a **Pendientes** tag: confirm the local **“Evolución desactualizada… No se envió nada a la IA.”** banner appears (no network call), **Actualizar con IA** consent (first remote send) and rerun, then confirm the EVO reflects the new data and the banner disappears.
6. Open **Entrega de guardia**: generate, confirm **Planes** is a short action list (no repeated diagnoses/treatments/done pending block), edit a cell, copy, WhatsApp/Email links, Nota `.md`, Word `.docx` opens, fullscreen/rotate on a phone or narrow pane.
7. Reload Obsidian: beds, drafts, recorrida/pendientes, note references and handoff edits persist. Close/reopen views; confirm no duplicate sticky bars or console errors.
