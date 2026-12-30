# Troubleshooting and FAQ

## The plugin doesn't load or shows an update requirement

**Obsidian 1.11.4+** is required because API keys use Obsidian's SecretStorage. Update Obsidian on desktop/mobile and reload the plugin.

## “Missing API key” / “Configure the API key to process”

Open Settings → Evolución AI, select the provider, paste its key (or choose Ollama local which needs none), click **Test connection**. The key is stored in SecretStorage. After an update, legacy keys in `data.json` are migrated automatically on load.

## Connection works but I get 404 / model errors

- Click **Refresh models** and select an available model; or type the exact model id under **Model (editable)** (for Ollama use the exact tag from `ollama list`).
- Check the base URL: OpenAI-compatible servers usually expect `/v1`; Gemini preset includes `/v1beta/openai`.
- For Ollama from a phone, use the computer's LAN IP (not `localhost`) and start Ollama with `OLLAMA_HOST=0.0.0.0`.

## “The base URL must use https://…”

Remote endpoints must be HTTPS to protect clinical data. HTTP is allowed only for localhost, private LAN addresses, `.local`, or hostname `ollama`. Use an https endpoint (or local Ollama) instead of plain HTTP to a public server.

## Local Ollama is slow or times out

- First request loads the model into memory; wait or use a smaller model (`medgemma2:e4b`).
- Raise Ollama context length (16K+); the default 4K may truncate or fail on long notes.
- Timeout is 10 minutes for local endpoints; check RAM and CPU/GPU resources.

## Photos are not being read

The selected model must support vision. Use e.g. `gemini-2.5-flash`, `gpt-4o`, or a vision-capable Ollama model; the token chip warns if the model cannot read images. Check the photo date if the model should cite study dates.

## Column is over the limit / Shorten doesn't reduce enough

- **Shorten** runs one extra AI pass on over-limit columns. If still over, edit the column manually or raise the limit in Settings / Text limits (advanced menu).
- Setting a limit to 0 disables the limit for that column.
- Check the counter unit (characters vs words).

## Guardian warnings / “Data not found in source text”

Guardians compare numbers, dates, drugs, and diagnoses in the output against the pasted source. If the source truly contains the data but the AI wrote it differently (abbreviation, brand vs generic), edit the output or source; if not grounded, remove it. Copy/share actions ask for confirmation when ungrounded data remains.

## Result tabs are empty

After processing, check the active tab (DX/EVO/PLAN/Send). Before processing, empty tabs on mobile show **Process now / Go to Data**. If a bed has no columns and you switch to a result tab, the guided empty state appears.

## Language: how do I switch to English (or Spanish)?

Settings → Evolución AI → **Idioma / Language**: Automatic (Obsidian), Español, English. The settings tab updates immediately; reopen the Evolución AI panel/handoff view to refresh their labels. In the browser mockup use `?lang=en` or **Menú ▾ → English (interface) / Español (interfaz)**. Generated clinical content follows the template/source language.

## Where are my notes and backups?

- Notes: `Evoluciones/YY-MM-DD <bed or patient>.md` (folder configurable).
- Handoff: `Evoluciones/YY-MM-DD Entrega de guardia.md` and `.docx`.
- Backups: Settings → Beds backup → **Export JSON** writes `Evoluciones/Exportadas/Backup camas <date>.json`.
- Drafts/photos pending: IndexedDB (device-local, not in vault).

## Word file does not download (mockup/preview)

Some embedded browsers block automatic blob downloads. The mockup opens a Word preview with **Download .docx**, **Open in tab**, and **Copy HTML**. In the real plugin the `.docx` is written to `Evoluciones/` and opened/shared from the vault; no browser download is needed.

## WhatsApp/Email/Share behavior

- **Share** uses the OS share sheet if available; otherwise copies the text with a notice.
- **WhatsApp** opens `wa.me` for texts under ~2,000 characters; longer texts try the share sheet, otherwise are copied with a warning (no silent truncation).
- **Email** opens `mailto:` with subject/body prefilled; long bodies depend on the mail app's limits.

## Data storage on mobile / sync

Drafts/photos are device-local in IndexedDB; notes/exports sync if the vault syncs. API keys are in SecretStorage (not synced by the plugin's `data.json`). If Obsidian is killed while picking a gallery image, reopening restores drafts from IndexedDB.

## Backup import fails

The JSON must be an Evolución AI backup exported from Settings (app marker `evolucion-ai`). Malformed or foreign JSON is rejected with a readable error; import requires confirmation and replaces current beds.

## Reset / start clean

- Clear/delete individual beds from the menu.
- **Restore columns and options** in Settings resets options but preserves keys, model, base URL, templates.
- Delete the plugin folder/data for a full reset; remove vault notes/backups separately.

## Security / privacy questions

See [PRIVACY.md](../PRIVACY.md), [SECURITY.md](../SECURITY.md), and [DATA-AND-PRIVACY.md](DATA-AND-PRIVACY.md). Never post patient data or API keys in issues.
