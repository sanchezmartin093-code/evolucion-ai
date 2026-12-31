import { App, Notice, PluginSettingTab, Setting, type SettingDefinitionItem } from "obsidian";
import type { ButtonComponent } from "obsidian";
import type EvolucionPlugin from "./main";
import { DEFAULT_COLUMNS, PROVIDER_PRESETS, providerIdFor } from "./core";
import {
  fetchQuota,
  listModels,
  modelInfoFor,
  testConnection,
  type ModelInfo,
  type QuotaInfo,
} from "./ai";
import { exportAllData, importAllData, parseBackupJson } from "./draft";
import { saveBackupFile } from "./notes";
import { OnboardingModal } from "./onboarding";
import {
  DEFAULT_TEMPLATE_ID,
  builtinTemplates,
  type ClinicalTemplate,
} from "./templates";
import {
  DEFAULT_TEMPLATES_FOLDER,
  deleteVaultTemplate,
  listAllTemplates,
  saveTemplateToVault,
} from "./templateStore";
import { tr, tf } from "./i18n";
import {
  DEFAULT_SETTINGS,
  formatSystemsEditor,
  formatTokenCount,
  mergeSettings,
  parseSystemsEditor,
  providerKeyFor,
  providerName,
} from "./settingsModel";

export * from "./settingsModel";

function markDestructive(button: ButtonComponent): void {
  const modern = (button as unknown as Record<string, unknown>)["set" + "Destructive"];
  if (typeof modern === "function") {
    (modern as () => void).call(button);
  } else {
    button.buttonEl?.addClass("mod-warning");
  }
}

export class EvolucionSettingTab extends PluginSettingTab {
  private plugin: EvolucionPlugin;
  private templates: ClinicalTemplate[] = builtinTemplates();
  private templatesLoadedFor = "";
  private editorTemplateId = "";
  private quotaInfo: QuotaInfo | null = null;
  private editorDraft: {
    name: string;
    specialty: string;
    systems: string;
    instructions: string;
    omitEmpty: boolean;
    uppercase: boolean;
  } | null = null;

  constructor(app: App, plugin: EvolucionPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  /** Imperative settings remain in display(); this override keeps search metadata available. */
  getSettingDefinitions(): SettingDefinitionItem[] {
    return [];
  }

  display(): void {
    this.render();
    const folder = this.plugin.settings.templatesFolder;
    if (this.templatesLoadedFor !== folder) {
      void this.reloadTemplates();
    }
  }

  private async reloadTemplates(): Promise<void> {
    const folder = this.plugin.settings.templatesFolder;
    this.templates = await listAllTemplates(this.app, folder);
    this.templatesLoadedFor = folder;
    this.plugin.templates = this.templates;
    this.render();
  }

  private selectedTemplate(): ClinicalTemplate {
    const id = this.editorTemplateId || this.plugin.settings.templateId;
    return (
      this.templates.find((template) => template.id === id) ??
      this.templates.find((template) => template.id === this.plugin.settings.templateId) ??
      this.templates.find((template) => template.id === DEFAULT_TEMPLATE_ID) ??
      this.templates[0]
    );
  }

  private loadEditorDraft(): void {
    const template = this.selectedTemplate();
    if (!template) return;
    this.editorDraft = {
      name: template.name,
      specialty: template.specialty,
      systems: formatSystemsEditor(template.systems),
      instructions: template.instructions.join("\n"),
      omitEmpty: template.omitEmpty,
      uppercase: template.uppercase,
    };
  }

  private modelInfo(): ModelInfo {
    const settings = this.plugin.settings;
    const provider = providerIdFor(settings.baseUrl);
    const cache = settings.modelCache;
    if (cache && cache.providerId === provider) {
      const found = cache.models.find((model) => model.id === settings.model);
      if (found) return found;
    }
    return modelInfoFor(provider, settings.model);
  }

  private async refreshModels(button?: { setDisabled(value: boolean): unknown; setButtonText(value: string): unknown }): Promise<void> {
    const settings = this.plugin.settings;
    const provider = providerIdFor(settings.baseUrl);
    const original = this.modelInfo();
    button?.setDisabled(true);
    button?.setButtonText(tr("Actualizando…"));
    try {
      const models = await listModels({
        baseUrl: settings.baseUrl,
        apiKey: providerKeyFor(settings, provider),
      });
      if (!models.length) {
        new Notice(tr("El proveedor no devolvió modelos."), 5000);
        return;
      }
      settings.modelCache = {
        providerId: provider,
        fetchedAt: new Date().toISOString(),
        models: models.slice(0, 300),
      };
      await this.plugin.saveSettings();
      new Notice(tf("Modelos actualizados: {count}.", { count: models.length }), 4000);
      this.render();
    } catch (error) {
      new Notice(error instanceof Error ? error.message : String(error), 8000);
    } finally {
      button?.setDisabled(false);
      button?.setButtonText(original.id ? tr("Actualizar modelos") : tr("Actualizar"));
    }
  }

  private render(): void {
    const { containerEl } = this;
    const settings = this.plugin.settings;
    const provider = providerIdFor(settings.baseUrl);
    const providerLabel = providerName(provider);
    containerEl.empty();

    /* ---------- Primeros pasos ---------- */
    new Setting(containerEl).setName(tr("Primeros pasos")).setHeading();
    new Setting(containerEl)
      .setName(tr("Probá el plugin con datos ficticios"))
      .setDesc(
        tr("1) Elegí proveedor, pegá tu API key y tocá «Probar conexión». 2) En el panel, «Cargar ejemplo» agrega una cama con datos ficticios. 3) Tocá Procesar y revisá DX, EVO y PLAN. 4) «Entrega de guardia» arma la tabla y exporta Word (.docx). Las API keys se guardan en SecretStorage de Obsidian, no en data.json."),
      )
      .addButton((button) =>
        button.setButtonText(tr("Abrir guía de 3 pasos")).onClick(() => {
          new OnboardingModal(this.app, this.plugin).open();
        }),
      )
      .addButton((button) =>
        button.setButtonText(tr("Cargar ejemplo en el panel")).onClick(() => {
          void this.plugin.activateView().then((view) => view?.loadExample());
        }),
      );

    new Setting(containerEl)
      .setName(tr("Modo de privacidad"))
      .setDesc(
        tr("Elegí cómo querés procesar: en la nube (Google Gemini, OpenAI, OpenRouter) o local con Ollama. En modo local el texto y las fotos no salen de tu equipo o red."),
      )
      .addButton((button) =>
        button.setButtonText(tr("Usar nube")).onClick(async () => {
          const preset = PROVIDER_PRESETS.find((item) => item.id === "gemini");
          if (!preset) return;
          settings.baseUrl = preset.baseUrl;
          settings.model = preset.model;
          settings.apiKey = settings.providerKeys[preset.id] ?? "";
          await this.plugin.saveSettings();
          this.render();
          new Notice(tr("Modo nube (Google Gemini) seleccionado. Pegá tu API key y probá la conexión."), 5000);
        }),
      )
      .addButton((button) =>
        button.setButtonText(tr("Usar Ollama local")).onClick(async () => {
          const preset = PROVIDER_PRESETS.find((item) => item.id === "ollama");
          if (!preset) return;
          settings.baseUrl = preset.baseUrl;
          settings.model = preset.model;
          settings.apiKey = "";
          await this.plugin.saveSettings();
          this.render();
          new Notice(tr("Modo local (Ollama) seleccionado. Arrancá Ollama y probá la conexión; los datos quedan en tu red."), 5000);
        }),
      );

    new Setting(containerEl)
      .setName(tr("Idioma / Language"))
      .setDesc(
        tr("Elegí el idioma de la interfaz. El contenido clínico generado sigue el idioma de la plantilla y del texto original."),
      )
      .addDropdown((dropdown) => {
        dropdown.addOption("auto", tr("Automático (Obsidian)"));
        dropdown.addOption("es", tr("Español"));
        dropdown.addOption("en", tr("English"));
        dropdown.setValue(settings.language);
        dropdown.onChange(async (value) => {
          settings.language = value === "es" || value === "en" ? value : "auto";
          await this.plugin.saveSettings();
          this.render();
          new Notice(tr("Idioma cambiado. Volvé a abrir las vistas de Evolución AI para aplicar el idioma."), 5000);
        });
      });

    /* ---------- API y modelo ---------- */
    new Setting(containerEl).setName(tr("Proveedor y modelo")).setHeading();

    new Setting(containerEl)
      .setName(tr("Proveedor"))
      .setDesc(
        tr("Cada proveedor guarda su propia API key, URL base y modelo. Cambiá de proveedor sin volver a pegar la clave."),
      )
      .addDropdown((dropdown) => {
        for (const preset of PROVIDER_PRESETS) dropdown.addOption(preset.id, preset.name);
        dropdown.setValue(provider);
        dropdown.onChange(async (value) => {
          const preset = PROVIDER_PRESETS.find((item) => item.id === value);
          if (!preset || !preset.baseUrl) return;
          settings.baseUrl = preset.baseUrl;
          settings.model = preset.model;
          settings.apiKey = settings.providerKeys[preset.id] ?? "";
          await this.plugin.saveSettings();
          this.render();
        });
      });

    new Setting(containerEl)
      .setName(tr("URL base del API"))
      .setDesc(
        tr("Endpoint compatible con OpenAI. Debe usar https:// (solo localhost/LAN y Ollama pueden usar http://). Por defecto Google Gemini (necesita clave de Google AI Studio). Otros: OpenAI https://api.openai.com/v1 · OpenRouter https://openrouter.ai/api/v1 · Ollama local http://localhost:11434/v1 · Ollama en tu Mac desde el Pixel http://IP-DE-TU-MAC:11434/v1"),
      )
      .addText((text) => {
        text.inputEl.addClass("evolucion-setting-wide");
        text
          .setPlaceholder(DEFAULT_SETTINGS.baseUrl)
          .setValue(settings.baseUrl)
          .onChange(async (value) => {
            settings.baseUrl = value.trim();
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName(tf("API key de {provider}", { provider: providerLabel }))
      .setDesc(
        tr("Se guarda en el llavero seguro de Obsidian (SecretStorage), fuera de data.json y de Obsidian Sync. Dejala vacía si usás Ollama local."),
      )
      .addText((text) => {
        text.inputEl.type = "password";
        text.inputEl.autocomplete = "off";
        text.inputEl.addClass("evolucion-setting-wide");
        text
          .setPlaceholder("AIza…")
          .setValue(providerKeyFor(settings, provider))
          .onChange((value) => {
            this.plugin.saveProviderKey(provider, value);
          });
      });

    if (provider === "ollama") {
      new Setting(containerEl)
        .setName(tr("Modelos locales con Ollama (MedGemma 2)"))
        .setDesc(
          tr("1) Instalá Ollama y bajá el modelo: ollama pull medgemma2:e4b (4B, ~7 GB, corre con 8–12 GB de RAM) o ollama pull medgemma2:26b (MoE, ~18 GB, pide 24 GB+ de RAM). ") +
            tr("2) Usá «Actualizar modelos» y elegí el que quieras; «Probar conexión» verifica que responda. ") +
            tr("3) Subí el contexto en la app de Ollama (Settings → Context length, 16K o más) o arrancá con OLLAMA_CONTEXT_LENGTH=16384 ollama serve: por defecto usa 4K y puede cortar notas largas. ") +
            tr("4) Para usarlo desde el Pixel en la misma Wi-Fi: arrancá Ollama con OLLAMA_HOST=0.0.0.0 ollama serve y poné en la URL base http://IP-DE-TU-MAC:11434/v1 (sin API key). ") +
            tr("El modelo corre en tu equipo: los datos no salen de tu red, pero la velocidad y la calidad dependen de la RAM y del modelo elegido."),
        );
    }

    const cache = settings.modelCache;
    const providerModels = cache && cache.providerId === provider ? cache.models : [];
    const info = this.modelInfo();
    const infoChips: string[] = [
      tf("Modelo: {model}", { model: settings.model || "—" }),
      tf("Contexto: {tokens} tokens", { tokens: formatTokenCount(info.contextWindow) }),
      tf("Salida máxima: {tokens} tokens", { tokens: formatTokenCount(info.maxOutput) }),
      info.vision ? tr("Visión: sí (lee fotos)") : tr("Visión: no verificada"),
    ];
    new Setting(containerEl)
      .setName(tr("Modelo"))
      .setDesc(infoChips.join(" · "))
      .addDropdown((dropdown) => {
        dropdown.addOption("", providerModels.length ? tr("Elegí un modelo…") : tr("Actualizá la lista…"));
        for (const model of providerModels.slice(0, 200)) {
          const ctx = model.contextWindow
            ? ` · ${formatTokenCount(model.contextWindow)} ctx`
            : "";
          const vis = model.vision ? " · 👁" : "";
          dropdown.addOption(model.id, `${model.id}${ctx}${vis}`);
        }
        const known = providerModels.some((model) => model.id === settings.model);
        if (settings.model && !known) dropdown.addOption(settings.model, settings.model);
        dropdown.setValue(settings.model);
        dropdown.onChange(async (value) => {
          if (!value) return;
          settings.model = value;
          await this.plugin.saveSettings();
          this.render();
        });
      })
      .addButton((button) => {
        button.setButtonText(tr("Actualizar modelos")).onClick(async () => {
          await this.refreshModels(button);
        });
      });

    new Setting(containerEl)
      .setName(tr("Modelo (editable)"))
      .setDesc(
        tr("Para leer fotos de estudios tiene que ser un modelo con visión (p. ej. gemini-2.5-flash, gpt-4o, medgemma2:e4b o medgemma2:26b en Ollama). En Ollama usá el nombre exacto que muestra ollama list."),
      )
      .addText((text) => {
        text.inputEl.addClass("evolucion-setting-wide");
        text
          .setPlaceholder("gemini-2.5-flash")
          .setValue(settings.model)
          .onChange(async (value) => {
            settings.model = value.trim();
            await this.plugin.saveSettings();
          });
      });

    const usage = settings.usage[provider];
    const today = new Date().toISOString().slice(0, 10);
    const todayUsage = usage && usage.date === today ? usage : null;
    const usedToday = todayUsage
      ? todayUsage.promptTokens + todayUsage.completionTokens
      : 0;
    const budget = settings.dailyTokenBudget;
    const tokensLines: string[] = [];
    tokensLines.push(
      todayUsage
        ? tf("Consumo local de hoy: {requests} solicitud(es) · {prompt} entrada + {completion} salida = {total} tokens.", {
            requests: todayUsage.requests,
            prompt: formatTokenCount(todayUsage.promptTokens),
            completion: formatTokenCount(todayUsage.completionTokens),
            total: formatTokenCount(usedToday),
          })
        : tr("Consumo local de hoy: sin solicitudes registradas todavía."),
    );
    if (budget > 0) {
      tokensLines.push(
        tf("Presupuesto diario: {budget} tokens · restante estimado: {remaining}.", {
          budget: formatTokenCount(budget),
          remaining: formatTokenCount(Math.max(0, budget - usedToday)),
        }),
      );
    }
    const limits = settings.rateLimits;
    if (limits && limits.providerId === provider) {
      const parts: string[] = [];
      if (limits.limits.remainingTokens !== undefined) {
        parts.push(
          tf("{remaining}{limit} tokens restantes", {
            remaining: formatTokenCount(limits.limits.remainingTokens),
            limit:
              limits.limits.limitTokens !== undefined
                ? ` / ${formatTokenCount(limits.limits.limitTokens)}`
                : "",
          }),
        );
      }
      if (limits.limits.remainingRequests !== undefined) {
        parts.push(tf("{remaining} requests restantes", { remaining: formatTokenCount(limits.limits.remainingRequests) }));
      }
      if (parts.length) {
        tokensLines.push(
          tf("Último request ({at}): {parts}.", {
            at: limits.at || tr("hoy"),
            parts: parts.join(" · "),
          }),
        );
      }
    }
    if (provider === "openrouter") {
      tokensLines.push(
        this.quotaInfo
          ? this.quotaInfo.note
          : tr("OpenRouter informa saldo y crédito: usá «Consultar saldo»."),
      );
    } else if (provider === "gemini") {
      tokensLines.push(
        tr("Google Gemini no expone la cuota restante por API: se muestra el consumo local y tu presupuesto diario (también podes configurar RPD/TPM en tu plan de AI Studio)."),
      );
    } else if (provider === "ollama") {
      tokensLines.push(
        tf("Modelo local: sin costo ni cuota de tokens; el único límite es la ventana de contexto del modelo ({context}) y la memoria de tu equipo.", {
          context: info.contextWindow
            ? tf("{tokens} tokens", { tokens: formatTokenCount(info.contextWindow) })
            : tr("desconocida: actualizá la lista de modelos"),
        }),
      );
    } else {
      tokensLines.push(
        tr("Si el proveedor envía cabeceras x-ratelimit-* en sus respuestas, el contador de arriba se completa solo."),
      );
    }

    const tokensBlock = containerEl.createDiv({ cls: "evolucion-setting-block" });
    new Setting(tokensBlock)
      .setName(tr("Tokens disponibles y consumo"))
      .setDesc(tokensLines.join(" "))
      .addButton((button) => {
        if (provider === "openrouter") {
          button.setButtonText(tr("Consultar saldo")).onClick(async () => {
            button.setDisabled(true);
            try {
              this.quotaInfo = await fetchQuota({
                baseUrl: settings.baseUrl,
                apiKey: providerKeyFor(settings, provider),
              });
              new Notice(this.quotaInfo?.note ?? tr("Sin datos de saldo."), 6000);
            } catch (error) {
              new Notice(error instanceof Error ? error.message : String(error), 8000);
            } finally {
              button.setDisabled(false);
              this.render();
            }
          });
        } else {
          button.setButtonText(tr("Actualizar modelos")).onClick(async () => {
            await this.refreshModels(button);
          });
        }
      });

    new Setting(containerEl)
      .setName(tr("Presupuesto diario de tokens"))
      .setDesc(
        tr("Tope estimado por día para tu control (0 = sin tope). El plugin cuenta los tokens que el proveedor informa en cada respuesta."),
      )
      .addText((text) => {
        text.inputEl.type = "number";
        text.inputEl.min = "0";
        text.inputEl.step = "1000";
        text.inputEl.addClass("evolucion-setting-limit");
        text.setValue(String(settings.dailyTokenBudget)).onChange(async (value) => {
          const parsed = Number.parseInt(value, 10);
          settings.dailyTokenBudget =
            Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
          await this.plugin.saveSettings();
        });
      });

    const currentPrice = settings.customPrices[settings.model];
    new Setting(containerEl)
      .setName(tr("Precio de entrada (US$ por 1M tokens)"))
      .setDesc(tr("Opcional: sobrescribe el precio estimado para el modelo actual."))
      .addText((text) => {
        text.inputEl.type = "number";
        text.inputEl.min = "0";
        text.inputEl.step = "0.01";
        text.inputEl.addClass("evolucion-setting-limit");
        text.setPlaceholder("auto").setValue(
          currentPrice ? String(currentPrice.input) : "",
        ).onChange(async (value) => {
          const parsed = Number.parseFloat(value);
          const prev = settings.customPrices[settings.model] ?? { input: 0, output: 0 };
          if (Number.isFinite(parsed) && parsed >= 0) {
            settings.customPrices[settings.model] = { ...prev, input: parsed };
          } else {
            delete settings.customPrices[settings.model];
          }
          await this.plugin.saveSettings();
        });
      });
    new Setting(containerEl)
      .setName(tr("Precio de salida (US$ por 1M tokens)"))
      .setDesc(tr("Opcional: sobrescribe el precio estimado para el modelo actual."))
      .addText((text) => {
        text.inputEl.type = "number";
        text.inputEl.min = "0";
        text.inputEl.step = "0.01";
        text.inputEl.addClass("evolucion-setting-limit");
        text.setPlaceholder("auto").setValue(
          currentPrice ? String(currentPrice.output) : "",
        ).onChange(async (value) => {
          const parsed = Number.parseFloat(value);
          const prev = settings.customPrices[settings.model] ?? { input: 0, output: 0 };
          if (Number.isFinite(parsed) && parsed >= 0) {
            settings.customPrices[settings.model] = { ...prev, output: parsed };
          } else {
            delete settings.customPrices[settings.model];
          }
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName(tr("Temperatura"))
      .setDesc(tr("Qué tan creativo es el modelo. Bajo = más fiel al texto original."))
      .addSlider((slider) =>
        slider
          .setLimits(0, 1, 0.1)
          .setValue(settings.temperature)
          .onChange(async (value) => {
            settings.temperature = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName(tr("Probar conexión"))
      .setDesc(tr("Envía un mensaje mínimo al modelo para verificar URL, clave y modelo."))
      .addButton((button) => {
        button.setButtonText(tr("Probar")).onClick(async () => {
          const original = button.buttonEl.textContent ?? tr("Probar");
          button.setDisabled(true);
          button.setButtonText(tr("Probando…"));
          try {
            const reply = await testConnection({
              baseUrl: settings.baseUrl,
              apiKey: providerKeyFor(settings, provider),
              model: settings.model,
            });
            new Notice(tf("Conexión OK: {reply}", { reply: reply || tr("(respuesta vacía)") }), 5000);
          } catch (error) {
            new Notice(
              error instanceof Error ? error.message : String(error),
              8000,
            );
          } finally {
            button.setDisabled(false);
            button.setButtonText(original);
          }
        });
      });

    /* ---------- Plantillas ---------- */
    new Setting(containerEl).setName(tr("Plantillas por especialidad")).setHeading();

    const activeTemplate = this.selectedTemplate();
    new Setting(containerEl)
      .setName(tr("Plantilla activa"))
      .setDesc(
        activeTemplate
          ? `${activeTemplate.specialty} · ${activeTemplate.systems.length} ${tr("sistemas")} · ${activeTemplate.builtin ? tr("incluida en el plugin") : tf("nota del vault: {path}", { path: activeTemplate.path ?? activeTemplate.name })}${activeTemplate.omitEmpty ? tr(" · omite sistemas sin datos") : tr(" · muestra SIN DATOS REGISTRADOS")}${activeTemplate.uppercase ? tr(" · MAYÚSCULAS") : ""}`
          : tr("Elegí la plantilla que define el orden de sistemas y las guías de la evolución."),
      )
      .addDropdown((dropdown) => {
        for (const template of this.templates) {
          dropdown.addOption(
            template.id,
            `${template.name}${template.source === "vault" ? tr("(vault)") : ""}`,
          );
        }
        dropdown.setValue(activeTemplate?.id ?? settings.templateId);
        dropdown.onChange(async (value) => {
          settings.templateId = value;
          this.editorTemplateId = "";
          this.editorDraft = null;
          await this.plugin.saveSettings();
          this.render();
        });
      })
      .addButton((button) => {
        button.setButtonText("Ver nota").onClick(() => {
          const template = this.selectedTemplate();
          if (!template?.path) return;
          const file = this.app.vault.getAbstractFileByPath(template.path);
          if (file) void this.app.workspace.getLeaf(true).openFile(file as never);
        });
      });

    new Setting(containerEl)
      .setName(tr("Carpeta de plantillas en el vault"))
      .setDesc(
        tr("Cada plantilla propia es una nota .md editable en esta carpeta (en la raíz de la bóveda) y se sincroniza con Obsidian Sync."),
      )
      .addText((text) => {
        text
          .setPlaceholder(DEFAULT_TEMPLATES_FOLDER)
          .setValue(settings.templatesFolder)
          .onChange(async (value) => {
            settings.templatesFolder = value.trim() || DEFAULT_TEMPLATES_FOLDER;
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName(tr("Editar o duplicar plantilla"))
      .setDesc(
        tr("Elegí una plantilla para editarla. Las incluidas se pueden duplicar como nota nueva; las del vault se pueden modificar o borrar."),
      )
      .addDropdown((dropdown) => {
        const selected = this.selectedTemplate();
        for (const template of this.templates) {
          dropdown.addOption(
            template.id,
            `${template.name}${template.source === "vault" ? tr("(vault)") : ""}`,
          );
        }
        dropdown.setValue(selected?.id ?? settings.templateId);
        dropdown.onChange((value) => {
          this.editorTemplateId = value;
          this.editorDraft = null;
          this.render();
        });
      });

    if (!this.editorDraft) this.loadEditorDraft();
    const draft = this.editorDraft;
    const template = this.selectedTemplate();
    if (draft && template) {
      const block = containerEl.createDiv({ cls: "evolucion-setting-block evolucion-template-editor" });
      new Setting(block)
        .setName(tr("Nombre de la plantilla"))
        .addText((text) => {
          text.inputEl.addClass("evolucion-setting-wide");
          text.setValue(draft.name).onChange((value) => {
            draft.name = value;
          });
        });

      new Setting(block).setName(tr("Especialidad")).addText((text) => {
        text.setValue(draft.specialty).onChange((value) => {
          draft.specialty = value;
        });
      });

      new Setting(block)
        .setName(tr("Sistemas (uno por línea: SISTEMA: guía)"))
        .setDesc(tr("El orden de las líneas es el orden en que salen en la Evolución. Ej.: HEMODINÁMICO: Estable o inestable; vasoactivos..."))
        .addTextArea((area) => {
          area.inputEl.rows = Math.min(18, Math.max(6, template.systems.length + 2));
          area.inputEl.addClass("evolucion-setting-textarea");
          area.setValue(draft.systems).onChange((value) => {
            draft.systems = value;
          });
        });

      new Setting(block)
        .setName(tr("Instrucciones de la plantilla (una por línea)"))
        .addTextArea((area) => {
          area.inputEl.rows = 3;
          area.inputEl.addClass("evolucion-setting-textarea");
          area.setValue(draft.instructions).onChange((value) => {
            draft.instructions = value;
          });
        });

      new Setting(block)
        .setName(tr("Omitir sistemas sin datos"))
        .setDesc(
          tr("Desactivado: escribe SIN DATOS REGISTRADOS en los sistemas vacíos. Activado: omite la línea del sistema vacío."),
        )
        .addToggle((toggle) =>
          toggle.setValue(draft.omitEmpty).onChange((value) => {
            draft.omitEmpty = value;
          }),
        );

      new Setting(block)
        .setName(tr("Escribir en MAYÚSCULAS"))
        .addToggle((toggle) =>
          toggle.setValue(draft.uppercase).onChange((value) => {
            draft.uppercase = value;
          }),
        );

      const buildEdited = (name: string): ClinicalTemplate | null => {
        const systems = parseSystemsEditor(draft.systems);
        if (!systems.length) {
          new Notice(tr("La plantilla necesita al menos un sistema (uno por línea)."));
          return null;
        }
        return {
          id: template.source === "vault" ? template.id : `vault-${name}`,
          name,
          specialty: draft.specialty.trim() || tr("Personalizada"),
          description: template.description,
          systems,
          omitEmpty: draft.omitEmpty,
          uppercase: draft.uppercase,
          leadWithChanges: template.leadWithChanges,
          showClinicalDays: template.showClinicalDays,
          instructions: draft.instructions
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean),
          studyRules: template.studyRules,
          builtin: false,
          source: "vault",
          path: template.path,
        };
      };

      const actions = block.createDiv({ cls: "evolucion-setting-actions" });
      if (template.source === "vault") {
        actions.createEl("button", { cls: "mod-cta", text: tr("Guardar cambios") }).addEventListener(
          "click",
          () => {
            void (async () => {
              const name = draft.name.trim() || template.name;
              const edited = buildEdited(name);
              if (!edited) return;
              await saveTemplateToVault(this.app, settings.templatesFolder, edited, template.path);
              await this.reloadTemplates();
              this.plugin.refreshViews();
              new Notice(tf("Plantilla actualizada: {name}", { name }), 4000);
            })();
          },
        );
        actions.createEl("button", { text: tr("Eliminar del vault") }).addEventListener("click", () => {
          void (async () => {
            await deleteVaultTemplate(this.app, template.path ?? "");
            if (settings.templateId === template.id) settings.templateId = DEFAULT_TEMPLATE_ID;
            await this.plugin.saveSettings();
            this.editorTemplateId = "";
            this.editorDraft = null;
            await this.reloadTemplates();
            new Notice(tr("Plantilla eliminada."), 4000);
          })();
        });
      }
      actions.createEl("button", {
        cls: "mod-cta",
        text: tr("Guardar como plantilla nueva en el vault"),
      }).addEventListener("click", () => {
        void (async () => {
          let name = draft.name.trim() || template.name;
          if (template.source === "vault" && name === template.name) {
            name = `${name} (copia)`;
          }
          const edited = buildEdited(name);
          if (!edited) return;
          edited.id = `vault-${name}`;
          edited.path = undefined;
          try {
            const file = await saveTemplateToVault(this.app, settings.templatesFolder, edited);
            await this.reloadTemplates();
            const saved = this.templates.find((item) => item.path === file.path);
            if (saved) {
              settings.templateId = saved.id;
              this.editorTemplateId = saved.id;
              this.editorDraft = null;
              await this.plugin.saveSettings();
            }
            this.plugin.refreshViews();
            new Notice(tf("Plantilla guardada en el vault: {path}", { path: file.path }), 5000);
            this.render();
          } catch (error) {
            new Notice(
              tf("No se pudo guardar la plantilla: {error}", {
                error: error instanceof Error ? error.message : String(error),
              }),
              6000,
            );
          }
        })();
      });
    }

    /* ---------- Columnas y límites ---------- */
    new Setting(containerEl).setName(tr("Columnas y límites")).setHeading();
    new Setting(containerEl).setDesc(
      tr("Cada columna tiene su título, la instrucción que recibe la IA y su límite máximo de extensión. Límite 0 = sin límite. El contador del panel usa la unidad elegida."),
    ).setClass("evolucion-setting-note");

    settings.columns.forEach((column, index) => {
      new Setting(containerEl)
        .setName(tf("Columna {n}: título", { n: index + 1 }))
        .addText((text) => {
          text.setValue(column.title).onChange(async (value) => {
            const trimmed = value.trim();
            column.title = trimmed || DEFAULT_COLUMNS[index].title;
            await this.plugin.saveSettings();
          });
        });

      const block = containerEl.createDiv({ cls: "evolucion-setting-block" });
      new Setting(block)
        .setName(tr("Instrucción para la IA"))
        .setDesc(tr("Qué debe contener esta columna y con qué formato."))
        .addTextArea((area) => {
          area.inputEl.rows = 3;
          area.inputEl.addClass("evolucion-setting-textarea");
          area.setValue(column.instruction).onChange(async (value) => {
            column.instruction = value;
            await this.plugin.saveSettings();
          });
        });

      new Setting(containerEl)
        .setName(tf("Límite de \"{title}\"", { title: column.title }))
        .setDesc(tr("0 = sin límite."))
        .addToggle((toggle) =>
          toggle
            .setValue(column.limitEnabled !== false)
            .setTooltip(tr("Activar o desactivar límite"))
            .onChange(async (value) => {
              column.limitEnabled = value;
              await this.plugin.saveSettings();
            }),
        )
        .addText((text) => {
          text.inputEl.type = "number";
          text.inputEl.min = "0";
          text.inputEl.step = "1";
          text.inputEl.addClass("evolucion-setting-limit");
          text.setPlaceholder("0").setValue(String(column.limit));
          text.onChange(async (value) => {
            const parsed = Number.parseInt(value, 10);
            column.limit =
              Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
            await this.plugin.saveSettings();
          });
          text.inputEl.addEventListener("blur", () => {
            text.setValue(String(column.limit));
          });
        })
        .addDropdown((dropdown) =>
          dropdown
            .addOption("chars", tr("Caracteres"))
            .addOption("words", tr("Palabras"))
            .setValue(column.unit)
            .onChange(async (value) => {
              column.unit = value === "words" ? "words" : "chars";
              await this.plugin.saveSettings();
            }),
        );
    });

    new Setting(containerEl).setName(tr("Opciones")).setHeading();

    new Setting(containerEl)
      .setName(tr("Acortar automáticamente"))
      .setDesc(
        tr("Si una columna supera su límite, el plugin hace una pasada extra de IA para acortarla, conservando diagnósticos, fechas, valores alterados, dosis y plan."),
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.autoShorten).onChange(async (value) => {
          settings.autoShorten = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName(tr("Empezar cada sistema con lo nuevo"))
      .setDesc(
        tr("En la Evolución, cada sistema (neurológico, hemodinámico, etc.) empieza directamente con los cambios respecto de las notas previas, si los hay; si no, con SIN CAMBIOS. Sin línea general de cambios."),
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.leadWithChanges).onChange(async (value) => {
          settings.leadWithChanges = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName(tr("Días clínicos"))
      .setDesc(
        tr("Agrega DÍA X DE INTERNACIÓN / DÍA X DE ANTIBIÓTICO cuando las fechas del texto lo permiten. Si el texto no alcanza, no se inventa."),
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.showClinicalDays).onChange(async (value) => {
          settings.showClinicalDays = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName(tr("Guardar nota en el vault"))
      .setDesc(
        tr("Guarda el resultado (3 columnas en mayúsculas) junto con el texto original y las fotos adjuntas. Nombre: YY-MM-DD + cama o paciente."),
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.saveNote).onChange(async (value) => {
          settings.saveNote = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Carpeta de notas")
      .setDesc(tr("Carpeta del vault donde se guardan las notas y la subcarpeta adjuntos/."))
      .addText((text) => {
        text
          .setPlaceholder("Evoluciones")
          .setValue(settings.notesFolder)
          .onChange(async (value) => {
            settings.notesFolder = value.trim() || "Evoluciones";
            await this.plugin.saveSettings();
          });
      });

    const extraBlock = containerEl.createDiv({ cls: "evolucion-setting-block" });
    new Setting(extraBlock)
      .setName("Instrucciones adicionales")
      .setDesc(
        tr("Se agregan al final del prompt del sistema. Útil para ajustar estilo o agregar reglas propias del servicio."),
      )
      .addTextArea((area) => {
        area.inputEl.rows = 4;
        area.inputEl.addClass("evolucion-setting-textarea");
        area.setValue(settings.extraInstructions).onChange(async (value) => {
          settings.extraInstructions = value;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl).setName(tr("Backup de camas")).setHeading();

    new Setting(containerEl)
      .setName(tr("Exportar camas a JSON"))
      .setDesc(
        tr("Guarda todas las camas con sus borradores, columnas y fotos en Evoluciones/Exportadas/Backup camas <fecha>.json"),
      )
      .addButton((button) =>
        button.setButtonText(tr("Exportar JSON")).onClick(async () => {
          button.setDisabled(true);
          try {
            await this.plugin.flushAllViews();
            const payload = await exportAllData();
            const file = await saveBackupFile(this.app, {
              notesFolder: settings.notesFolder,
              createdAt: new Date(),
              json: JSON.stringify(payload, null, 2),
            });
            new Notice(tf("Backup guardado: {path}", { path: file.path }), 6000);
          } catch (error) {
            new Notice(
              `No se pudo exportar: ${error instanceof Error ? error.message : String(error)}`,
              6000,
            );
          } finally {
            button.setDisabled(false);
          }
        }),
      );

    new Setting(containerEl)
      .setName(tr("Importar camas desde JSON"))
      .setDesc(
        tr("Reemplaza todas las camas actuales por las del backup. Pide confirmación antes de abrir el archivo."),
      )
      .addButton((button) => {
        let armed = false;
        let armTimer: number | null = null;
        const input = containerEl.createEl("input", {
          cls: "evolucion-visually-hidden",
          attr: { type: "file", accept: ".json,application/json" },
        });
        const disarm = (): void => {
          armed = false;
          if (armTimer !== null) {
            window.clearTimeout(armTimer);
            armTimer = null;
          }
          button.setButtonText(tr("Importar JSON"));
          button.buttonEl.removeClass("mod-warning");
        };
        input.addEventListener("change", () => {
          void (async () => {
            const file = input.files?.[0];
            input.value = "";
            if (!file) return;
            try {
              const payload = parseBackupJson(await file.text());
              const count = await importAllData(payload);
              void this.plugin.reloadViewBeds();
              new Notice(
                tf("Importadas {count} camas. Se reemplazaron las camas actuales.", { count }),
                6000,
              );
            } catch (error) {
              new Notice(
                tf("No se pudo importar: {error}", {
                  error: error instanceof Error ? error.message : String(error),
                }),
                6000,
              );
            }
          })();
        });
        button.onClick(() => {
          if (!armed) {
            armed = true;
            button.setButtonText(tr("¿Reemplazar camas?"));
            markDestructive(button);
            armTimer = window.setTimeout(() => {
              armTimer = null;
              disarm();
            }, 4000);
            return;
          }
          disarm();
          input.value = "";
          input.click();
        });
      });

    new Setting(containerEl)
      .setName(tr("Restaurar columnas y opciones"))
      .setDesc(
        tr("Vuelve a los valores por defecto sin tocar la URL base, las claves, el modelo ni las plantillas."),
      )
      .addButton((button) => {
        button.setButtonText(tr("Restaurar"));
        markDestructive(button);
        button.onClick(async () => {
            const fresh = mergeSettings(null);
            this.plugin.settings = {
              ...fresh,
              baseUrl: settings.baseUrl,
              apiKey: settings.apiKey,
              model: settings.model,
              providerKeys: settings.providerKeys,
              remoteConsentHost: settings.remoteConsentHost,
              templateId: settings.templateId,
              templatesFolder: settings.templatesFolder,
            };
            await this.plugin.saveSettings();
            new Notice(tr("Columnas y opciones restauradas."));
            this.render();
        });
      });
  }
}
