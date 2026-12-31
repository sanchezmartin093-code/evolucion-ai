import { App, Modal, Notice } from "obsidian";
import type EvolucionPlugin from "./main";
import { testConnection } from "./ai";
import { tr, tf } from "./i18n";
import { providerKeyFor } from "./settingsModel";
import { providerIdFor } from "./core";

/** Guided 3-step onboarding: provider/connection → example → first note. */
export class OnboardingModal extends Modal {
  private plugin: EvolucionPlugin;

  constructor(app: App, plugin: EvolucionPlugin) {
    super(app);
    this.plugin = plugin;
  }

  private get state(): { connect: boolean; example: boolean; panel: boolean } {
    const saved = this.plugin.settings.onboardingProgress;
    return {
      connect: Boolean(saved?.connect),
      example: Boolean(saved?.example),
      panel: Boolean(saved?.panel),
    };
  }

  private mark(key: "connect" | "example" | "panel"): void {
    this.plugin.settings.onboardingProgress = { ...this.state, [key]: true };
    void this.plugin.saveSettings();
  }

  onOpen(): void {
    this.render();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private render(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("evolucion-onboarding");
    contentEl.createEl("h2", { text: tr("Primeros pasos") });
    const done = ["connect", "example", "panel"].filter((key) => this.state[key as "connect"]).length;
    contentEl.createDiv({
      cls: "evolucion-onboarding-progress",
      text: tf("{done} de 3 pasos completados", { done }),
    });
    const steps = contentEl.createDiv({ cls: "evolucion-onboarding-steps" });

    this.buildStep(
      steps,
      1,
      "1. Proveedor y conexión",
      "Elegí en Ajustes el proveedor (nube u Ollama local), pegá tu API key y probá la conexión.",
      "Probar conexión",
      this.state.connect,
      "Conexión OK.",
      async () => {
        const settings = this.plugin.settings;
        const provider = providerIdFor(settings.baseUrl);
        await testConnection({
          baseUrl: settings.baseUrl,
          apiKey: providerKeyFor(settings, provider),
          model: settings.model,
        });
        this.mark("connect");
        new Notice(tr("Conexión OK."), 4000);
        this.render();
      },
    );

    this.buildStep(
      steps,
      2,
      "2. Cargá un caso de ejemplo",
      "Agrega un paciente ficticio para probar el panel sin datos reales.",
      "Cargar ejemplo",
      this.state.example,
      "Ejemplo cargado.",
      async () => {
        const view = await this.plugin.activateView();
        await view?.loadExample();
        this.mark("example");
        this.render();
      },
    );

    this.buildStep(
      steps,
      3,
      "3. Procesá tu primera nota",
      "Volvé al panel, tocá Procesar y revisá DX, EVO y PLAN antes de copiar.",
      "Ir al panel",
      this.state.panel,
      "Panel abierto.",
      async () => {
        await this.plugin.activateView();
        this.mark("panel");
        this.render();
        this.close();
      },
    );
  }

  private buildStep(
    parent: HTMLElement,
    step: number,
    title: string,
    desc: string,
    buttonText: string,
    done: boolean,
    doneLabel: string,
    action: () => Promise<void>,
  ): void {
    const card = parent.createDiv({ cls: done ? "evolucion-onboarding-step is-done" : "evolucion-onboarding-step" });
    card.dataset.step = String(step);
    card.createDiv({ cls: "evolucion-onboarding-step-title", text: tr(title) });
    card.createDiv({ cls: "evolucion-onboarding-step-desc", text: tr(desc) });
    const actions = card.createDiv({ cls: "evolucion-onboarding-step-actions" });
    const button = actions.createEl("button", { text: tr(buttonText), attr: { type: "button" } });
    button.addEventListener("click", () => {
      button.disabled = true;
      void action()
        .catch((error) => {
          new Notice(error instanceof Error ? error.message : String(error), 7000);
        })
        .finally(() => {
          button.disabled = false;
        });
    });
    if (done) card.createDiv({ cls: "evolucion-onboarding-step-status", text: `✓ ${tr(doneLabel)}` });
  }
}
