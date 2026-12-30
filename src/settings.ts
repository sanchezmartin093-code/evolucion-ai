import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type EvolucionPlugin from "./main";
import type { ColumnSpec } from "./core";
import { DEFAULT_COLUMNS, PROVIDER_PRESETS, mergeColumnSpecs, providerIdFor } from "./core";
import { testConnection } from "./ai";
import { exportAllData, importAllData, parseBackupJson } from "./draft";
import { saveBackupFile } from "./notes";

export interface EvolucionSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  columns: ColumnSpec[];
  extraInstructions: string;
  autoShorten: boolean;
  leadWithChanges: boolean;
  showClinicalDays: boolean;
  saveNote: boolean;
  notesFolder: string;
  activeBedId: string;
}

export const DEFAULT_SETTINGS: EvolucionSettings = {
  baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  apiKey: "",
  model: "gemini-2.5-flash",
  temperature: 0.2,
  columns: DEFAULT_COLUMNS,
  extraInstructions: "",
  autoShorten: true,
  leadWithChanges: true,
  showClinicalDays: true,
  saveNote: true,
  notesFolder: "Evoluciones",
  activeBedId: "",
};

export function mergeSettings(
  loaded: Partial<EvolucionSettings> | null | undefined,
): EvolucionSettings {
  const defaults: EvolucionSettings = {
    ...DEFAULT_SETTINGS,
    columns: mergeColumnSpecs(null),
  };
  if (!loaded || typeof loaded !== "object") return defaults;
  const temperature =
    typeof loaded.temperature === "number" && Number.isFinite(loaded.temperature)
      ? Math.min(1, Math.max(0, loaded.temperature))
      : defaults.temperature;
  return {
    baseUrl: typeof loaded.baseUrl === "string" ? loaded.baseUrl : defaults.baseUrl,
    apiKey: typeof loaded.apiKey === "string" ? loaded.apiKey : defaults.apiKey,
    model: typeof loaded.model === "string" ? loaded.model : defaults.model,
    temperature,
    columns: mergeColumnSpecs(loaded.columns),
    extraInstructions:
      typeof loaded.extraInstructions === "string"
        ? loaded.extraInstructions
        : defaults.extraInstructions,
    autoShorten:
      typeof loaded.autoShorten === "boolean" ? loaded.autoShorten : defaults.autoShorten,
    leadWithChanges:
      typeof loaded.leadWithChanges === "boolean"
        ? loaded.leadWithChanges
        : defaults.leadWithChanges,
    showClinicalDays:
      typeof loaded.showClinicalDays === "boolean"
        ? loaded.showClinicalDays
        : defaults.showClinicalDays,
    saveNote: typeof loaded.saveNote === "boolean" ? loaded.saveNote : defaults.saveNote,
    notesFolder:
      typeof loaded.notesFolder === "string" && loaded.notesFolder.trim()
        ? loaded.notesFolder.trim()
        : defaults.notesFolder,
    activeBedId: typeof loaded.activeBedId === "string" ? loaded.activeBedId : "",
  };
}

export class EvolucionSettingTab extends PluginSettingTab {
  private plugin: EvolucionPlugin;

  constructor(app: App, plugin: EvolucionPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    const settings = this.plugin.settings;
    containerEl.empty();

    new Setting(containerEl).setName("Proveedor de IA").setHeading();

    new Setting(containerEl)
      .setName("Proveedor")
      .setDesc(
        "Elegí un proveedor para completar la URL base y el modelo (podés editarlos después).",
      )
      .addDropdown((dropdown) => {
        for (const preset of PROVIDER_PRESETS) dropdown.addOption(preset.id, preset.name);
        dropdown.setValue(providerIdFor(settings.baseUrl));
        dropdown.onChange(async (value) => {
          const preset = PROVIDER_PRESETS.find((item) => item.id === value);
          if (!preset || !preset.baseUrl) return;
          settings.baseUrl = preset.baseUrl;
          settings.model = preset.model;
          await this.plugin.saveSettings();
          this.display();
        });
      });

    new Setting(containerEl)
      .setName("URL base del API")
      .setDesc(
        "Endpoint compatible con OpenAI. Por defecto Google Gemini (necesita clave de Google AI Studio). Otros: OpenAI https://api.openai.com/v1 · OpenRouter https://openrouter.ai/api/v1 · Ollama local http://localhost:11434/v1",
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
      .setName("API key")
      .setDesc(
        "Se guarda solo en data.json de este plugin, en tu dispositivo. Para Gemini, creá una clave en Google AI Studio. Dejala vacía si usás Ollama local.",
      )
      .addText((text) => {
        text.inputEl.type = "password";
        text.inputEl.autocomplete = "off";
        text.inputEl.addClass("evolucion-setting-wide");
        text
          .setPlaceholder("AIza…")
          .setValue(settings.apiKey)
          .onChange(async (value) => {
            settings.apiKey = value.trim();
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("Modelo")
      .setDesc(
        "Para leer fotos de estudios tiene que ser un modelo con visión, por ejemplo gemini-2.5-flash o gemini-2.5-pro.",
      )
      .addText((text) => {
        text
          .setPlaceholder("gemini-2.5-flash")
          .setValue(settings.model)
          .onChange(async (value) => {
            settings.model = value.trim();
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("Temperatura")
      .setDesc("Qué tan creativo es el modelo. Bajo = más fiel al texto original.")
      .addSlider((slider) =>
        slider
          .setLimits(0, 1, 0.1)
          .setValue(settings.temperature)
          .setDynamicTooltip()
          .onChange(async (value) => {
            settings.temperature = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Probar conexión")
      .setDesc("Envía un mensaje mínimo al modelo para verificar URL, clave y modelo.")
      .addButton((button) => {
        button.setButtonText("Probar").onClick(async () => {
          const original = button.buttonEl.textContent ?? "Probar";
          button.setDisabled(true);
          button.setButtonText("Probando…");
          try {
            const reply = await testConnection({
              baseUrl: settings.baseUrl,
              apiKey: settings.apiKey,
              model: settings.model,
            });
            new Notice(`Conexión OK: ${reply || "(respuesta vacía)"}`, 5000);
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

    new Setting(containerEl).setName("Columnas y límites").setHeading();
    new Setting(containerEl).setDesc(
      "Cada columna tiene su título, la instrucción que recibe la IA y su límite máximo de extensión. Límite 0 = sin límite. El contador del panel usa la unidad elegida.",
    ).setClass("evolucion-setting-note");

    settings.columns.forEach((column, index) => {
      new Setting(containerEl)
        .setName(`Columna ${index + 1}: título`)
        .addText((text) => {
          text.setValue(column.title).onChange(async (value) => {
            const trimmed = value.trim();
            column.title = trimmed || DEFAULT_COLUMNS[index].title;
            await this.plugin.saveSettings();
          });
        });

      const block = containerEl.createDiv({ cls: "evolucion-setting-block" });
      new Setting(block)
        .setName("Instrucción para la IA")
        .setDesc("Qué debe contener esta columna y con qué formato.")
        .addTextArea((area) => {
          area.inputEl.rows = 3;
          area.inputEl.addClass("evolucion-setting-textarea");
          area.setValue(column.instruction).onChange(async (value) => {
            column.instruction = value;
            await this.plugin.saveSettings();
          });
        });

      new Setting(containerEl)
        .setName(`Límite de "${column.title}"`)
        .setDesc("0 = sin límite.")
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
            .addOption("chars", "Caracteres")
            .addOption("words", "Palabras")
            .setValue(column.unit)
            .onChange(async (value) => {
              column.unit = value === "words" ? "words" : "chars";
              await this.plugin.saveSettings();
            }),
        );
    });

    new Setting(containerEl).setName("Opciones").setHeading();

    new Setting(containerEl)
      .setName("Acortar automáticamente")
      .setDesc(
        "Si una columna supera su límite, el plugin hace una pasada extra de IA para acortarla, conservando diagnósticos, fechas, valores alterados, dosis y plan.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.autoShorten).onChange(async (value) => {
          settings.autoShorten = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Empezar cada sistema con lo nuevo")
      .setDesc(
        "En la Evolución, cada sistema (neurológico, hemodinámico, etc.) empieza directamente con los cambios respecto de las notas previas, si los hay; si no, con SIN CAMBIOS. Sin línea general de cambios.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.leadWithChanges).onChange(async (value) => {
          settings.leadWithChanges = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Días clínicos")
      .setDesc(
        "Agrega DÍA X DE INTERNACIÓN / DÍA X DE ANTIBIÓTICO cuando las fechas del texto lo permiten. Si el texto no alcanza, no se inventa.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.showClinicalDays).onChange(async (value) => {
          settings.showClinicalDays = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Guardar nota en el vault")
      .setDesc(
        "Guarda el resultado (3 columnas en mayúsculas) junto con el texto original y las fotos adjuntas.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.saveNote).onChange(async (value) => {
          settings.saveNote = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Carpeta de notas")
      .setDesc("Carpeta del vault donde se guardan las notas y la subcarpeta adjuntos/.")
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
        "Se agregan al final del prompt del sistema. Útil para ajustar estilo o agregar reglas propias del servicio.",
      )
      .addTextArea((area) => {
        area.inputEl.rows = 4;
        area.inputEl.addClass("evolucion-setting-textarea");
        area.setValue(settings.extraInstructions).onChange(async (value) => {
          settings.extraInstructions = value;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl).setName("Backup de camas").setHeading();

    new Setting(containerEl)
      .setName("Exportar camas a JSON")
      .setDesc(
        "Guarda todas las camas con sus borradores, columnas y fotos en Evoluciones/Exportadas/Backup camas <fecha>.json",
      )
      .addButton((button) =>
        button.setButtonText("Exportar JSON").onClick(async () => {
          button.setDisabled(true);
          try {
            await this.plugin.flushAllViews();
            const payload = await exportAllData();
            const file = await saveBackupFile(this.app, {
              notesFolder: settings.notesFolder,
              createdAt: new Date(),
              json: JSON.stringify(payload, null, 2),
            });
            new Notice(`Backup guardado: ${file.path}`, 6000);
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
      .setName("Importar camas desde JSON")
      .setDesc(
        "Reemplaza todas las camas actuales por las del backup. Pide confirmación antes de abrir el archivo.",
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
          button.setButtonText("Importar JSON");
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
              this.plugin.reloadViewBeds();
              new Notice(
                `Importadas ${count} camas. Se reemplazaron las camas actuales.`,
                6000,
              );
            } catch (error) {
              new Notice(
                `No se pudo importar: ${error instanceof Error ? error.message : String(error)}`,
                6000,
              );
            }
          })();
        });
        button.onClick(() => {
          if (!armed) {
            armed = true;
            button.setButtonText("¿Reemplazar camas?");
            button.setWarning();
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
      .setName("Restaurar columnas y opciones")
      .setDesc("Vuelve a los valores por defecto sin tocar la URL base, la clave ni el modelo.")
      .addButton((button) =>
        button
          .setButtonText("Restaurar")
          .setWarning()
          .onClick(async () => {
            const fresh = mergeSettings(null);
            this.plugin.settings = {
              ...fresh,
              baseUrl: settings.baseUrl,
              apiKey: settings.apiKey,
              model: settings.model,
            };
            await this.plugin.saveSettings();
            new Notice("Columnas y opciones restauradas.");
            this.display();
          }),
      );
  }
}
