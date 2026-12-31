# Evolucion AI

[English](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/README.md) · [Español](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/README.es.md)

![Obsidian 1.11.4+](https://img.shields.io/badge/Obsidian-1.11.4%2B-7c3aed?style=flat-square)
![Desktop & Mobile](https://img.shields.io/badge/Desktop%20%26%20Mobile-supported-0f172a?style=flat-square)
![License MIT](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)
![Latest release](https://img.shields.io/github/v/release/sanchezmartin093-code/evolucion-ai?style=flat-square)

**Evolucion AI** is a free, open-source Obsidian community plugin that turns pasted clinical progress notes and lab photos into copy-ready **Diagnosis**, **Evolution** and **Plan** columns, then builds a ward-handoff table you can export to Word.

![Evolucion AI workflow: paste a clinical note and lab photo, process, review the three columns and copy](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/01-hero-workflow.gif)

> **Clinical documentation aid.** The output is a draft: always review it against the source before copying it into the medical record. This plugin is **not a medical device**, is not certified, and does not by itself make you HIPAA/GDPR compliant. AI can make mistakes — verify numbers, dates, drugs and doses.

## Why Evolucion AI

- **Clinical safety first** — deterministic guardians check clinical days, route studies, correct drug names, and flag or remove data that is not backed by the source. Inline review highlights ungrounded numbers, dates, drugs and diagnoses before copy.
- **Built for busy rounds** — mobile-first bed tabs, one draft per patient, queue processing, persistent drafts, Recorrida and Pendientes checklists, and a continuous handoff table.
- **Handoff in one click** — generate one row per bed (Bed · Affiliation data · Diagnoses · Treatment · Plans) and export a real Word `.docx`, a Markdown note, clipboard text, WhatsApp or email.
- **Privacy on your terms** — bring your own key for Gemini, OpenAI, OpenRouter or a custom endpoint, or run **100% local/offline with Ollama** (for example MedGemma). API keys live in Obsidian SecretStorage; no telemetry or plugin-owned servers.

## From raw notes to ready columns

| You bring | Evolucion AI gives you |
| --- | --- |
| Messy pasted notes and photos of lab reports | **DIAGNÓSTICO · EVOLUCIÓN · PLAN**, consolidated chronologically and copy-ready |
| A ward with several beds | One editable draft per bed, queue processing, per-bed history and undo |
| Decisions made on the round | **Recorrida** notes and **Pendientes** checklists that wait for an explicit AI update |
| A shift change | An editable **Entrega de guardia** table exported to standard `.docx` or `.md` |

## How it works

### 1. Install and connect

Install **Evolucion AI** from the Obsidian community plugin directory (or BRAT/manual), then pick **Use cloud** (Gemini, OpenAI, OpenRouter or custom) or **Use local Ollama**. The 3-step onboarding walks you through provider connection, a fictional example case and your first note.

![Evolucion AI first-run onboarding with three guided steps](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/02-onboarding-setup.png)

### 2. Paste notes and attach lab photos

Open the panel from the ribbon or command palette. In **Datos**, fill the optional **PACIENTE** field, paste the previous evolutions and attach lab/study photos with **Cargar desde Google Fotos o galería**. The token/cost estimate updates before you send anything.

![Data tab with patient, pasted clinical notes, synthetic lab photo attachment and token estimate](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/03-input-and-photos.png)

### 3. Process and review

Tap **Procesar**. The plugin builds uppercase **DX**, **EVO** and **PLAN** columns with configurable per-column limits, automatic shortening and deterministic guardians. Turn on **Modo revisión** to highlight unsupported data inline, and open **Historial** to compare versions line by line and restore any earlier draft.

![Evolucion AI review mode highlighting an ungrounded value with version history and lines added by AI](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/04-review-and-history.png)

### 4. Prepare the round and pending items

Use **Recorrida** for round decisions and **Pendientes** for a checkable per-bed list. Local edits never call the AI: the bed is marked stale and waits for an explicit **Actualizar con IA** or **Procesar** action. Completed items appear in the handoff Planes column under `- PENDIENTES REALIZADOS`.

![Recorrida notes and Pendientes checklist with one completed item on a bed](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/05-round-and-pendientes.png)

### 5. Build the ward handoff

Open **Entrega de guardia**, tap **Generar**, edit any cell inline, then export **Word** (`.docx`), **Nota** (`.md`), **Copiar**, **WhatsApp** or **Email**. The table keeps the bed column fixed on mobile and supports horizontal scrolling and fullscreen/rotate.

![Evolucion AI handoff view generating three bed rows and showing copy/export actions](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/06-handoff-export.gif)

### 6. Use it on the phone

The same panel and handoff table are designed for one-handed use on a phone: single-row toolbar, horizontally scrollable tabs, 44 px touch targets, persistent drafts and a collapsible header while scrolling.

![Evolucion AI mobile panel and ward handoff table side by side](https://raw.githubusercontent.com/sanchezmartin093-code/evolucion-ai/main/docs/assets/07-mobile-overview.png)

## Features

**Clinical output**
- Diagnosis, Evolution and Plan in uppercase Spanish medical style, with per-column character/word limits and live counters.
- Built-in templates (**Clínica Médica — Formato Martín**, Clínica Clásica, UTI, Cirugía, Guardia SOAP) plus custom templates stored as `.md` notes in your vault, with per-bed template override.
- Vision support for lab reports and study photos; study dates are read from the image or can be set manually.
- Deterministic guardians for clinical days, study routing, drug spelling and source grounding.

**Safety and control**
- Inline review mode, confirmation before copy/share when unsupported data remains, and per-bed version history with line diff and undo.
- Editable plain-text block synced both ways with the three columns.
- Explicit AI updates for Recorrida/Pendientes (no hidden calls), daily token budget warning and estimated cost chip.
- Keyboard shortcuts: `Ctrl/Cmd+Enter` process · `Alt+N` new day · `Alt+E` handoff · `Alt+R` review mode · `Alt+Z` undo.

**Beds and workflow**
- One draft per patient/bed (`C1: PÉREZ, JUAN`), add/rename/reorder/clear/delete, drag to reorder, double-click/tap to rename and **Nuevo día** to carry the previous evolution forward.
- Queue processing for pending beds or all beds again, with progress, stop after current bed and status per bed.
- Local drafts in IndexedDB; notes and exports in `Evoluciones/`; JSON backup/restore from Settings.

**Outputs and integration**
- Copy per column (persistent `Copiado ✓`), editable plain text, **Copiar todo**, native share, WhatsApp and email actions.
- Word `.docx` (real Office Open XML, A4 landscape, 8 mm margins, auto-fit to one sheet), Markdown note, clipboard, WhatsApp and email for the handoff.
- Bilingual UI (Spanish/English/automatic) and accessibility support: focus-visible rings, `aria-live` status, progressbar semantics and reduced-motion handling.

## Install

Requires **Obsidian 1.11.4 or newer** (desktop and mobile) because API keys are stored in Obsidian SecretStorage.

- **Community plugins**: *Settings → Community plugins → Browse* → search **Evolucion AI** → **Install** → **Enable**.
- **BRAT**: add `sanchezmartin093-code/evolucion-ai` as a beta plugin.
- **Manual**: download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/sanchezmartin093-code/evolucion-ai/releases/latest) and copy them into `<vault>/.obsidian/plugins/evolucion-ai/`.

## Quick start

1. Open **Settings → Evolucion AI**.
2. Choose a **Provider**, paste your API key (stored in SecretStorage) or select **Ollama local**, pick a model and click **Probar conexión**. For full offline use, use Ollama at `http://localhost:11434/v1` — no API key needed.
3. Open the panel from the ribbon (stethoscope) or command **Abrir Evolución AI**.
4. Optional: click **Cargar ejemplo** to load a fictional patient.
5. In **Datos**, paste notes into the previous-evolutions box, add photos with **Cargar desde Google Fotos o galería**, and tap **Procesar**. Use **Recorrida** and **Pendientes** per bed.
6. Review **DX**, **EVO** and **PLAN**; edit, shorten, copy or share.
7. Open **Entrega de guardia**, tap **Generar**, review/edit the table and export **Word** or **Nota**.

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
- **Network use:** when you process notes, generate a handoff, test a connection or refresh models, the text and images you provide are sent to the provider you configured. Remote endpoints must use **HTTPS**; plain HTTP is only accepted for localhost, Ollama on your LAN or private LAN addresses. The first clinical send to a remote host shows a consent modal naming that host; acceptance is stored per host. Local/LAN endpoints never ask.
- **API keys:** stored in **Obsidian SecretStorage** (not in `data.json` and not synced by Obsidian Sync). Legacy keys found in old `data.json` files are migrated and removed.
- **Local data:** notes and exports live in your vault (`Evoluciones/` by default, including `.docx`, `.md` and JSON backups); pending drafts and photos live in IndexedDB on the device; preferences live in `data.json`.
- **Clipboard:** reading happens only through the command **Procesar texto del portapapeles**; writing happens when you tap **Copiar** / **Copiar todo**. **WhatsApp** and **Email** open `wa.me` / `mailto:` links.
- **Sensitive data:** do not send identifiable patient data to third-party AI services unless your institution allows it. Use local Ollama or an approved endpoint for sensitive data; never include patient data or API keys in bug reports.
- Full details: [PRIVACY.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/PRIVACY.md) · [SECURITY.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/SECURITY.md) · [Data and privacy guide](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/DATA-AND-PRIVACY.md).

## FAQ

**What is Evolucion AI?**
Evolucion AI is an open-source clinical documentation plugin for Obsidian. It consolidates pasted medical progress notes and lab photos into three structured columns — Diagnosis, Evolution and Plan — and builds a ward-handoff table you can export to Word `.docx` or Markdown.

**Who is it for?**
Physicians, residents, hospitalists and clinical teams who document ward rounds in Obsidian. It is especially useful for Spanish-speaking clinical workflows: built-in templates produce uppercase Spanish clinical notes, and the interface can be switched between Spanish and English.

**Can I use it offline or with a local AI model?**
Yes. Choose **Ollama local** (for example MedGemma) for a local or LAN-only workflow with no API key. Cloud providers are optional: Google Gemini, OpenAI, OpenRouter or any OpenAI-compatible HTTPS endpoint.

**Does it work in Spanish?**
Yes. The interface supports Spanish, English or automatic language, and the built-in clinical templates generate Spanish medical notes such as **Clínica Médica — Formato Martín**, Clínica Clásica, UTI, Cirugía and Guardia SOAP.

**Does it replace clinical judgment or a medical record?**
No. The output is a draft and the plugin is not a medical device. Always review the source and verify numbers, dates, drugs and doses before copying it into the medical record; the inline review mode and deterministic guardians help with that check.

**How is patient data handled?**
There is no telemetry or plugin-owned server. Notes and exports stay in your vault, pending drafts in IndexedDB, and API keys in Obsidian SecretStorage. When you use a cloud provider, text and images are sent to the provider you configured; local/LAN endpoints stay on your device or network.

**Which providers and models are supported?**
Google Gemini, OpenAI, OpenRouter, local Ollama (such as MedGemma) and custom OpenAI-compatible endpoints. You can keep a separate URL, model and API key per provider.

## Guides

- [Getting started](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/GETTING-STARTED.md) — install, language, providers, Ollama, example case, first workflow
- [Daily workflow](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/WORKFLOW.md) — beds, input, processing, results, notes/drafts, backups, mobile, exports
- [Clinical templates](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/TEMPLATES.md) — built-in/custom templates, study routing, guardians
- [Providers and models](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/PROVIDERS.md) — presets, model lists, Ollama local/LAN, endpoint security, errors
- [Ward handoff](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/HANDOFF.md) — table columns, generation, navigation, `.docx`/`.md`/sharing
- [Troubleshooting & FAQ](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/TROUBLESHOOTING.md) · [FAQ](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/FAQ.md)
- [Development guide](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/DEVELOPMENT.md) — architecture, module map, testing, i18n, CSS conventions, release, manual QA
- [CHANGELOG.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/CHANGELOG.md) · [CONTRIBUTING.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/CONTRIBUTING.md)

## Development

```bash
npm install
npm run dev          # esbuild watch
npm run typecheck    # tsc --noEmit
npm test             # Vitest unit tests
npm run build        # typecheck + production bundle (main.js)
npm run e2e          # Playwright E2E (mockup + real styles.css fixtures)
npm run smoke:obsidian  # optional real Obsidian smoke (needs Obsidian installed)
```

- Zero runtime dependencies; the only external import is `obsidian`.
- README screenshots and GIFs are generated from a real isolated Obsidian instance using synthetic data and a local mock AI server: `node scripts/capture-readme-assets.mjs`.
- See [docs/DEVELOPMENT.md](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/docs/DEVELOPMENT.md) for the architecture and release process.
- Never use real patient data in tests, screenshots or issues.

## License

MIT © 2026 Martin Sanchez. See [LICENSE](https://github.com/sanchezmartin093-code/evolucion-ai/blob/main/LICENSE).
