# Privacy and data flow — Evolución AI

Last updated: 2026-12-30

Evolución AI is a local-first Obsidian plugin for drafting clinical documentation with an AI provider **you choose**. The plugin has **no telemetry, no analytics, no ads, no accounts, and no servers of its own**.

## What leaves your device

No clinical data leaves your device unless you trigger an AI action (**Procesar**, **Procesar pendientes/todas**, **Generar / Regenerar todas** in the handoff view, **Probar conexión**, **Actualizar modelos**, or OpenRouter balance). At that point:

- The text you pasted in the active bed, the patient label, and any attached study images are sent to the provider configured in **Settings → Evolución AI**. Before the first clinical send to a remote host (process, handoff generation, shorten), a consent modal names that host and requires confirmation; the accepted host is stored in `remoteConsentHost`. Local/LAN/Ollama hosts skip this modal.
- The active **system prompt** and **clinical template** instructions are also sent.
- For **Entrega de guardia**, the bed names, handoff cells (and bed columns when generating), and patient labels are sent.

Providers and domains (depending on your configuration):

| Provider | Domain / endpoint | Data sent | API key |
| --- | --- | --- | --- |
| Google Gemini | `generativelanguage.googleapis.com` | chat messages, images, model name; models list via API key | required |
| OpenAI | `api.openai.com` | chat messages, images, model name | required |
| OpenRouter | `openrouter.ai` | chat messages, images, model name; models list and balance with API key | required |
| Ollama (local or LAN) | `localhost:11434`, private LAN IP/host, or your Ollama host | chat messages, images, model name; model list | not needed |
| Custom endpoint | URL you enter (must be `https://`; `http://` only for localhost/LAN) | chat messages, images, model name | optional (depends on endpoint) |

Each provider's own privacy policy, data retention, and training terms apply to data sent to it. Check them and your institution's rules before using identifiable patient data with a cloud provider.

## What stays local

| Data | Where |
| --- | --- |
| Processed notes and exports | Vault folder `Evoluciones/` (configurable): `.md` notes, `YY-MM-DD Entrega de guardia.md`, `.docx`, and `Exportadas/` JSON backups |
| Drafts and pending photos | IndexedDB database `evolucion-ai` on the device |
| Settings and preferences | `data.json` in the plugin folder (Obsidian plugin data) |
| API keys | Obsidian **SecretStorage** (`app.secretStorage`), IDs `evolucion-ai-key-<provider>`; never written to `data.json` by v1.0.0+ |
| Handoff font size (default 12 px), column widths, focus/advanced mode, remote consent host | `data.json` (plugin settings) |
| Recorrida notes and Pendientes tags per bed | IndexedDB local draft (`beds` store). When included (default; pane toggle), Recorrida text and done pendientes are sent to the configured provider as prompt source on Procesar/Procesar pendientes so the model updates DX/EVO/PLAN; toggling off excludes them. Done pendientes are also appended locally to handoff Planes. |
| Token usage counters and model cache | `data.json` |
| Window/UI layout (Obsidian) | Obsidian's own workspace data |
| Rendered chart/images | Obsidian cache |

Legacy keys from versions before 1.0.0 (`apiKey` / `providerKeys` in `data.json`) are migrated into SecretStorage on first load and removed from `data.json`.

## Device capabilities used

- **Clipboard**: read only by the command **Procesar texto del portapapeles**; write when you copy/share text.
- **Vault files**: read/write notes, templates, exports, and backups inside the vault only. No files outside the vault are accessed.
- **External links/apps**: WhatsApp opens `wa.me`, email opens `mailto:`; Word on mobile can share the `.docx` via the operating system share sheet; Word on desktop can open the saved `.docx` with the default app.
- **Local storage**: IndexedDB for drafts/photos; `data.json` for settings; SecretStorage for API keys.
- **Network**: requests go only to the provider configured in Settings (and the domains above for model/balance lookups). No self-update, no dynamic ads, no code loading from the network.

## Data retention and deletion

- You control your vault: delete notes/exports/backups like any other file.
- **Limpiar cama** clears the active bed's draft and photos; **Borrar cama** removes the bed and its stored images. Clearing app/site data or uninstalling removes IndexedDB drafts.
- Removing the plugin does not delete files already written into your vault.
- API keys: clear the field in Settings or remove the plugin's secrets via Obsidian; clearing writes an empty secret.

## Clinical and legal notice

Evolución AI is a documentation drafting aid. Output can be incomplete or wrong; a qualified clinician must review every note before use. It is **not a medical device**, is **not certified**, and does not provide diagnosis or treatment advice. The plugin does not itself make you HIPAA, GDPR, or equivalent compliant. Do not include patient data or API keys in bug reports, issues, or screenshots.

## Contact

Open a GitHub issue **without patient data**. For security/privacy reports see [SECURITY.md](SECURITY.md).
