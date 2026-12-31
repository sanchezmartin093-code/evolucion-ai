# Data, privacy and security (practical guide)

This page summarizes what the plugin does with data; see [PRIVACY.md](../PRIVACY.md) and [SECURITY.md](../SECURITY.md) for the full policy and reporting process.

## What stays on your device

- **Vault notes and exports**: `Evoluciones/` (configurable): processed `.md` notes, handoff `.md`, `.docx`, `Exportadas/` JSON backups.
- **Drafts**: IndexedDB database `evolucion-ai` on the device (text, patient label, columns, pending photos, and per-bed **Recorrida** notes and **Pendientes** tags with their done state). When included (toggle on), the Recorrida text and **done** pendientes are sent to the configured AI provider as part of the processing prompt on **Procesar / Procesar pendientes**, so the model reruns and updates DX/EVO/PLAN; toggling a pane off excludes its data from that prompt. Done pendientes are also appended locally to the handoff Planes column.
- **Settings**: `data.json` in the plugin folder (provider URLs/models, templates selection, limits, UI language, focus/advanced mode, handoff font size and column widths, remote-consent host `remoteConsentHost`, usage counters, model cache). **No API keys.**
- **API keys**: Obsidian SecretStorage (`evolucion-ai-key-<provider>`), excluded from `data.json` and Sync.
- **No telemetry, no analytics, no ads, no plugin accounts, no self-update, no remote code loading.**

## What leaves your device and when

Only explicit actions send data to the provider configured in Settings. The first clinical send to a remote host (processing, handoff generation, shortening) requires accepting a consent modal that names that host; the accepted host is remembered in `remoteConsentHost`. Localhost/LAN/Ollama hosts never show the modal. Settings also starts with a **Privacy mode** choice (**Use cloud** / **Use local Ollama**).

The **Recorrida** notes and done **Pendientes** are included in the AI prompt only when their pane toggle is on and you run **Procesar / Procesar pendientes**; the model uses them as source data to update Diagnóstico, Evolución and PLAN. Unchecked pendientes and panes toggled off are not sent. The tags and notes stay stored in the local draft.

Actions that send data:

- **Procesar / Process** and **Process pending/all**: pasted text, patient label, images (if any), template/system prompts, model name.
- **Handoff Generate / Regenerate**: bed name, patient label, source text/columns or handoff cells, model name.
- **Test connection**, **Refresh models**, **Check balance**: minimal request to the provider; balance/model list may include the API key in headers/query as required by the provider API.

Provider domains: `generativelanguage.googleapis.com`, `api.openai.com`, `openrouter.ai`, your Ollama host, or your custom HTTPS endpoint. Remote hosts must use HTTPS; plain HTTP is only allowed for localhost, private LAN ranges, `.local`, or the `ollama` hostname. Provider terms, retention, and training policies apply; check your institution's rules before sending identifiable patient data to cloud providers.

## Device capabilities

- Clipboard read only via command **Process clipboard text**; write when copying/sharing.
- Vault read/write inside the vault only; no files outside the vault.
- External apps: `wa.me` (WhatsApp), `mailto:` (email), OS share sheet for text/files; Word can be opened by the default app on desktop.
- No Node.js/Electron APIs; works on mobile.

## Recommended practices for clinical use

1. Prefer **local Ollama** (the Settings privacy-mode button switches provider/base URL/model in one step) or an institution-approved provider/endpoint for identifiable patient data.
2. Confirm your institution permits the chosen provider and retention terms; the plugin is not HIPAA/GDPR certified and does not sign BAAs.
3. Keep the vault and backups on approved, encrypted devices; exclude sensitive folders from unapproved Sync/sharing.
4. Never attach real patient data, notes, or API keys to issues, PRs, or screenshots.
5. Treat AI output as a draft: verify numbers, dates, drugs, doses, and diagnoses before pasting into the medical record.
6. Use **Guardians** warnings and the grounding confirmation before copying/sharing.

## Deleting data

- **Limpiar cama / Clear bed**: clears active bed draft + photos; **Borrar cama / Delete bed** deletes the bed and its IndexedDB images.
- Delete notes/exports/backups from your vault like any file.
- Remove IndexedDB data via Obsidian/site data clearing or uninstalling the app; removing the plugin does not delete vault files.
- **API keys**: clear the key field in Settings (writes an empty secret) or remove secrets via Obsidian.
- Settings → **Restaurar columnas y opciones / Restore columns and options** resets settings but keeps keys, model, base URL, and templates.

## Reporting

- Bugs/features: GitHub issues **without patient data or secrets** (templates warn about this).
- Security: private advisory at https://github.com/sanchezmartin093-code/evolucion-ai/security/advisories/new (see [SECURITY.md](../SECURITY.md)).
