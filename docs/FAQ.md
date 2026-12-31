# FAQ

**Is this a medical device or an EHR?** No. It is a documentation drafting aid inside Obsidian. Output is a draft that a clinician must review; it is not certified and does not provide diagnosis or treatment advice.

**Does it work offline?** Yes with a local Ollama model (text and photos stay on your machine/LAN besides model calls to Ollama). Cloud providers need internet.

**Which Obsidian versions are supported?** 1.11.4 or newer, desktop and mobile. API keys rely on Obsidian SecretStorage (`app.secretStorage`).

**Where are API keys stored?** In Obsidian SecretStorage under IDs like `evolucion-ai-key-gemini`, not in `data.json` and not synced by the plugin's data file. Legacy keys are migrated and removed from `data.json` on load.

**Does the plugin ask before sending data to a remote provider?** Yes. The first clinical send to a remote host (processing, handoff generation, shortening) opens a consent modal naming that host; acceptance is remembered per host (`remoteConsentHost`). Local/LAN/Ollama endpoints never show it. Settings also offers a **Privacy mode** choice: **Use cloud** (Gemini) or **Use local Ollama**.

**Where do I write ward-round decisions and pending items?** Use the **Recorrida / Ward round** and **Pendientes / Pending** tabs. Both are per-bed and saved in local drafts (IndexedDB). Each pane has an **Incluir en EVO ✓ / Oculto en EVO** toggle (default included): when included, the Recorrida text and the pendientes marked **done** are sent to the AI as valid source data when you press **Procesar / Procesar pendientes**, so the model reruns and updates Diagnóstico, Evolución and PLAN together (and the plain text, saved note, and exports reflect it). Editing the Recorrida or toggling/adding/removing a pending never calls the AI by itself: it marks the bed pending and shows a local notice **“Evolución desactualizada… No se envió nada a la IA.”** with an **Actualizar con IA / Update with AI** button, so you decide when to spend tokens. The EVO is not rewritten until you press it or run Procesar/Procesar pendientes. Turning a toggle off excludes that data from the AI prompt. Checked-off pendientes also appear in the handoff's **Planes** column (concise actions only; no repeated diagnoses/treatments). Unchecked pendientes are not sent as "done" and are not added. In **Pendientes**, add an item and press **Agregar / Add** or Enter; each tag has a square checkbox for done/not done and a × to remove it.

**Why did the top bar not collapse while I was typing?** Collapse pauses while an editable field has focus (keyboard open on mobile) and needs real scrollable content; it resumes after you leave the field and scroll. It uses hysteresis and a short cooldown to avoid flicker.

**Why does Entrega de guardia show an error and not fill the table?** If the provider fails (commonly `503` high demand) or returns an empty response, the plugin reports the error and does **not** save an all-`SIN DATOS` row. The table falls back to local data (diagnostics/plan from the bed columns + done pendientes) so Nota/Word/Copy still work; try **Generar** again later or switch model/provider.

**Why did the plugin reject my HTTP endpoint?** Remote clinical data must use HTTPS. HTTP is only allowed for localhost, private LAN ranges, `.local`, or hostname `ollama`. Use HTTPS or local Ollama.

**Can I use a custom OpenAI-compatible server?** Yes: choose **Personalizado / Custom**, enter an HTTPS base URL and optional key. Model listing uses `<base>/models`; chat uses `<base>/chat/completions`.

**Does the UI support English?** Yes. Interface language is set in Settings → Evolución AI → **Idioma / Language** (Automatic/Español/English). The mockup supports `?lang=en` and a menu toggle. The generated clinical notes follow the template/source language (built-in templates produce Spanish clinical text); create a template in your language for other outputs.

**Which templates are included?** Clínica Médica — Formato Martín (default), Clínica Clásica, Terapia Intensiva (UTI), Cirugía General postoperatorio, Guardia SOAP. You can duplicate built-ins and create your own vault templates. See [TEMPLATES.md](TEMPLATES.md).

**Can I change a bed's template?** Yes, in advanced mode: Menú ▾ → Advanced mode → **Plantilla de esta cama… / Template for this bed…**.

**How do I move from previous days?** Use **Nuevo día / New day** in the menu: the previous columns are inserted as a dated base in the input and columns/photos are cleared. Or paste all prior notes and let the model consolidate.

**Why is there no “+ Pegar” button anymore?** Native paste (long-press on mobile, Cmd/Ctrl+V on desktop) works everywhere; the command **Process clipboard text** remains for the clipboard flow. Removing the button simplified the mobile bar.

**Where are my notes?** `Evoluciones/YY-MM-DD <bed or patient>.md` (folder configurable in Settings). Handoff exports go to the same folder as `YY-MM-DD Entrega de guardia.md` and `.docx`; backups in `Exportadas/`.

**What happens to drafts and pending photos?** Stored in IndexedDB (`evolucion-ai`) on the device so reloads/app kills don't lose work; notes and exports are vault files. Drafts are not synced by the plugin.

**How do I back up or restore beds?** Settings → Backup de camas → **Export JSON** / **Import JSON**. Import asks for confirmation and replaces current beds.

**Can I export to Word?** Yes, a standard `.docx` (Office Open XML), A4 landscape, 8 mm margins, auto-fit to one sheet. It opens in Word, LibreOffice, Google Docs, Pages, and WPS. The mockup opens a preview with Download `.docx`, Open in tab, and Copy HTML.

**Why did WhatsApp not open for a long text?** `wa.me` URLs are limited (~2,000 characters). For long texts, the plugin tries the OS share sheet and, if unavailable, copies the text with a warning instead of silently truncating it.

**Does the plugin send telemetry or analytics?** No. There are no plugin servers, accounts, ads, or analytics. Network calls only go to the provider you configure (plus fixed provider endpoints for model lists/balance). See PRIVACY.md.

**How do I report a bug or vulnerability?** Open a GitHub issue using the templates (never include patient data, vault contents, or API keys). For security issues use GitHub private vulnerability reporting (SECURITY.md).

**How do I contribute?** See [CONTRIBUTING.md](../CONTRIBUTING.md) and [DEVELOPMENT.md](DEVELOPMENT.md). Tests/fixtures must use synthetic data only.
