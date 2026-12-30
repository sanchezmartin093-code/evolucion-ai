# Clinical templates

Templates control how Evolution is structured: which systems appear, their order, guidance for the AI, completeness checks, and formatting rules.

## Built-in templates

Evolución AI ships with:

- **Clínica Médica — Formato Martín** (default): systems NEUROLÓGICO, HEMODINÁMICO, RESPIRATORIO, INFECCIOSO, RENAL, HEMATOLÓGICO, ABDOMEN, QUIRÚRGICO, METABÓLICO with detailed guidance for each.
- **Clínica Clásica**
- **Terapia Intensiva (UTI)**
- **Cirugía General postoperatorio**
- **Guardia SOAP**

Built-in templates can be viewed and duplicated as vault templates; they cannot be edited in place.

## Choosing templates

- **Global active template**: Settings → Plantillas por especialidad → **Plantilla activa / Active template**.
- **Per-bed override** (advanced mode): Menú ▾ → Advanced mode → **Plantilla de esta cama… / Template for this bed…** → choose a template or “Usar la global / Use global”.
- The selected template is stored with each bed; changing the global template affects beds that don't have an override.

## Custom templates in the vault

Custom templates are Markdown notes in the templates folder (default `Evoluciones/Plantillas/`) and sync with your vault/Obsidian Sync. Edit them from Settings → **Editar o duplicar plantilla / Edit or duplicate template**:

- **Nombre / Name**
- **Especialidad / Specialty**
- **Sistemas (uno por línea: SISTEMA: guía)** — one system per line; systems are rendered in this order. Accented uppercase names are normalized.
- **Instrucciones de la plantilla / Template instructions** — extra lines appended to the AI prompt.
- **Omitir sistemas sin datos / Omit systems without data** — off: write `SIN DATOS REGISTRADOS` for empty systems; on: omit that line.
- **Escribir en MAYÚSCULAS / Write in UPPERCASE** — toggle uppercase output.

Buttons: **Guardar como plantilla nueva en el vault / Save as new template in vault**, **Guardar cambios / Save changes**, **Eliminar del vault / Delete from vault**, **Duplicar plantilla / Duplicate template**.

### Example template file

```markdown
---
nombre: Guardia — SOAP conciso
especialidad: Guardia
omitir_vacios: true
mayusculas: true
---

## Sistemas

- SUBJETIVO: motivo de consulta y síntomas referidos.
- OBJETIVO: signos vitales, examen físico y estudios.
- EVALUACIÓN: diagnóstico(s) y problemas activos.
- PLAN: indicaciones, estudio y seguimiento.

## Instrucciones

- Mantener cada sección en una sola línea cuando sea posible.
```

The Settings editor is the safest way to create templates; it reads/writes the Markdown frontmatter and sections for you. If a template note is deleted outside the app, select another template in Settings.

## Study routing and guardians

Templates can define study routing rules (e.g., in the Martín template: leukocytes/formula/cultures → INFECCIOSO; Hb/platelets → HEMATOLÓGICO). Guardians use the active template's systems for completeness checks and its rules for relocating studies. All guardians are deterministic and run after the AI response; they don't call the model.

## Clinical language

Templates and prompts are written for Spanish clinical documentation. The interface can be switched to English, but generated notes follow the template/source language; to produce notes in another language, create a template with instructions in that language and paste source text in that language.

## Troubleshooting templates

- **“The template needs at least one system”** — add at least one line like `SISTEMA: guía` in the Systems box.
- A template is missing from the per-bed menu — check that its `.md` file is in the templates folder and reopen the menu; the plugin reloads templates on startup/settings refresh.
- Changed a template but output didn't change — processing uses the template at the time of the request; confirm the active template for that bed and reprocess.
