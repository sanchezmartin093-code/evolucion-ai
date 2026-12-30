# Getting started

Evolución AI runs inside Obsidian **1.11.4 or newer** on desktop and mobile. It has no runtime dependencies, no telemetry, and no plugin-owned servers.

## 1. Install

- **Community plugins** (once published): *Settings → Community plugins → Browse* → search **Evolución AI** → Install → Enable.
- **BRAT**: add `sanchezmartin093-code/evolucion-ai` as a beta plugin.
- **Manual**: copy `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release into `<vault>/.obsidian/plugins/evolucion-ai/` and enable the plugin.

## 2. Choose an interface language

*Settings → Evolución AI → Primeros pasos → Idioma / Language*:

- **Automático (Obsidian)** — Spanish when Obsidian is in Spanish, otherwise English.
- **Español** — UI in Spanish.
- **English** — UI in English.

The settings tab switches language immediately. Reopen an already-open Evolución AI panel or handoff view to apply the new language to its labels. Generated clinical text follows the active template and source text (the built-in templates produce Spanish clinical notes).

## 3. Configure the AI provider

1. Open **Settings → Evolución AI**.
2. Pick a **Provider** preset: Google Gemini (default), OpenAI, OpenRouter, Local Ollama, or Custom.
3. Paste the API key for that provider. Keys are stored in **Obsidian SecretStorage** (not `data.json`, not Obsidian Sync). Leave the key empty for Ollama.
4. Choose a **Model** from the list (use **Actualizar modelos / Refresh models** to query the provider) or type a model id under **Modelo (editable) / Model (editable)**.
5. Click **Probar conexión / Test connection**. A short `OK` reply confirms URL, key, and model.
6. Optional: set **Temperatura / Temperature** (0 is the most faithful to the source), **Presupuesto diario de tokens / Daily token budget**, and **Acortar automáticamente / Auto-shorten**.

### Provider endpoints

| Provider | Base URL | API key |
| --- | --- | --- |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | Google AI Studio key |
| OpenAI | `https://api.openai.com/v1` | OpenAI key |
| OpenRouter | `https://openrouter.ai/api/v1` | OpenRouter key |
| Local Ollama | `http://localhost:11434/v1` or `http://<LAN-IP>:11434/v1` | none |
| Custom | any `https://` endpoint | depends |

Remote endpoints must use `https://`. Plain `http://` is accepted only for `localhost`, `127.x`, private LAN ranges (`10.x`, `192.168.x`, `172.16–31.x`), `.local` hosts, or the single-label hostname `ollama`. See [PROVIDERS.md](PROVIDERS.md).

### Local Ollama (privacy-preserving)

1. Install Ollama and pull a vision model, e.g. `ollama pull medgemma2:e4b` (about 7 GB, runs with 8–12 GB RAM) or `ollama pull medgemma2:26b` (about 18 GB, needs 24 GB+ RAM).
2. In Ollama, raise the context length (16K or more) or start with `OLLAMA_CONTEXT_LENGTH=16384 ollama serve`.
3. To reach Ollama from a phone on the same Wi-Fi: start with `OLLAMA_HOST=0.0.0.0 ollama serve`, then set the base URL to `http://<your-computer-LAN-IP>:11434/v1`.
4. Click **Refresh models** and pick a model, then **Test connection**.

Local models have a longer timeout (10 minutes) and no per-token cost. Data stays on your machine/network.

## 4. Try the example case

Load a fictional patient without touching real data:

- In the panel: **Menú ▾ → Cargar ejemplo (datos ficticios)**, or the **Cargar ejemplo** button on the missing-API-key banner.
- In Settings: **Primeros pasos → Cargar ejemplo en el panel**.

This adds a bed named `Ejemplo` with patient label `PÉREZ, JUAN — EJEMPLO (DATOS FICTICIOS)` and a synthetic chest-pain/UTI course. Tap **Procesar / Process** to run the full pipeline.

## 5. First real workflow

1. Open the panel: ribbon **stethoscope** icon or command **Abrir Evolución AI / Open Evolución AI**.
2. Keep or rename the bed chip (`C1`, `C2`, …). Edit the patient label if useful (`PÉREZ, JUAN — CAMA 12 — CLÍNICA MÉDICA`).
3. In **Datos / Data**, paste the notes (long-press → Paste on mobile), or attach study photos with **Fotos / Photos**.
4. Tap **Procesar / Process**. The panel waits for the AI, applies guardians, saves the note, and switches to **EVO**.
5. Review **DX**, **EVO**, **PLAN**. Watch the counters, fix any guardian warnings, use **Acortar / Shorten** if a column exceeds its limit.
6. Copy the column, edit the plain text under **Enviar / Send**, or share via WhatsApp/Email/Share sheet.
7. For the ward list, open **Entrega de guardia / Ward handoff**, tap **Generar / Generate**, review cells, and export to Word, Markdown, clipboard, WhatsApp, or email.

## Next

- [WORKFLOW.md](WORKFLOW.md) — full daily workflow, beds, queue, exports, backups.
- [TEMPLATES.md](TEMPLATES.md) — built-in and custom templates.
- [PROVIDERS.md](PROVIDERS.md) — providers, models, quotas, Ollama.
- [HANDOFF.md](HANDOFF.md) — ward handoff sheet and exports.
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) — common errors and fixes.
- [DATA-AND-PRIVACY.md](DATA-AND-PRIVACY.md) — where data goes and how to delete it.
