import { App, Modal, Notice } from "obsidian";
import type { PendingImage } from "./images";
import { whatsAppDashes } from "./core";
import {
  WHATSAPP_TEXT_LIMIT,
  copyText,
  longTextNotice,
  shareTextNative,
  whatsappIconSvg,
} from "./uiUtils";
import { tr, tf } from "./i18n";

export class ConfirmModal extends Modal {
  private modalTitle: string;
  private message: string;
  private confirmLabel: string;
  private onConfirm: () => void;
  private onCancel?: () => void;
  private confirmed = false;

  constructor(
    app: App,
    title: string,
    message: string,
    confirmLabel: string,
    onConfirm: () => void,
    onCancel?: () => void,
  ) {
    super(app);
    this.modalTitle = title;
    this.message = message;
    this.confirmLabel = confirmLabel;
    this.onConfirm = onConfirm;
    this.onCancel = onCancel;
  }

  onOpen(): void {
    this.titleEl.setText(this.modalTitle);
    this.modalEl.addClass("evolucion-bed-modal");
    this.contentEl.createEl("p", { cls: "evolucion-confirm-text", text: this.message });
    const row = this.contentEl.createDiv({ cls: "evolucion-bed-modal-actions" });
    const confirm = row.createEl("button", { cls: "mod-warning", text: this.confirmLabel });
    const cancel = row.createEl("button", { text: tr("Cancelar") });
    confirm.addEventListener("click", () => {
      this.confirmed = true;
      this.close();
      this.onConfirm();
    });
    cancel.addEventListener("click", () => this.close());
    cancel.focus();
  }

  onClose(): void {
    const cancelled = !this.confirmed;
    this.contentEl.empty();
    if (cancelled) this.onCancel?.();
  }
}

export class ImagePreviewModal extends Modal {
  private image: PendingImage;

  constructor(app: App, image: PendingImage) {
    super(app);
    this.image = image;
  }

  onOpen(): void {
    this.titleEl.setText(this.image.name);
    this.modalEl.addClass("evolucion-lightbox-modal");
    const body = this.contentEl.createDiv({ cls: "evolucion-lightbox" });
    const img = body.createEl("img", {
      attr: {
        src: this.image.dataUrl,
        alt: this.image.name,
        title: tr("Clic para ampliar o reducir"),
      },
    });
    img.addEventListener("click", () => {
      img.classList.toggle("is-zoomed");
    });
    if (this.image.date) {
      body.createDiv({
        cls: "evolucion-lightbox-caption",
        text: tf("Fecha del estudio: {date}", { date: this.image.date }),
      });
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export class BedNameModal extends Modal {
  private modalTitle: string;
  private initial: string;
  private onSubmit: (value: string) => void;

  constructor(app: App, title: string, initial: string, onSubmit: (value: string) => void) {
    super(app);
    this.modalTitle = title;
    this.initial = initial;
    this.onSubmit = onSubmit;
  }

  onOpen(): void {
    this.titleEl.setText(this.modalTitle);
    this.modalEl.addClass("evolucion-bed-modal");
    const input = this.contentEl.createEl("input", {
      cls: "evolucion-patient-input",
      attr: { type: "text", "aria-label": tr("Nombre de la cama"), spellcheck: "false" },
    });
    input.value = this.initial;
    const row = this.contentEl.createDiv({ cls: "evolucion-bed-modal-actions" });
    const save = row.createEl("button", { cls: "mod-cta", text: tr("Guardar") });
    const cancel = row.createEl("button", { text: tr("Cancelar") });
    const submit = (): void => {
      const value = input.value.trim();
      if (!value) {
        new Notice(tr("Escribí un nombre para la cama."));
        return;
      }
      this.close();
      this.onSubmit(value);
    };
    save.addEventListener("click", () => submit());
    cancel.addEventListener("click", () => this.close());
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        submit();
      }
    });
    input.focus();
    input.select();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export class PlainTextModal extends Modal {
  private value: string;
  private onChange: (value: string) => void;
  private onCloseCallback?: () => void;

  constructor(app: App, value: string, onChange: (value: string) => void, onCloseCallback?: () => void) {
    super(app);
    this.value = value;
    this.onChange = onChange;
    this.onCloseCallback = onCloseCallback;
  }

  onOpen(): void {
    this.titleEl.setText(tr("Texto plano completo"));
    this.modalEl.addClass("evolucion-plain-modal");
    const body = this.contentEl.createDiv({ cls: "evolucion-plain-modal-body" });
    const area = body.createEl("textarea", {
      cls: "evolucion-plain-modal-text",
      attr: { spellcheck: "false", "aria-label": tr("Texto plano completo") },
    });
    area.value = this.value;
    area.addEventListener("input", () => {
      this.value = area.value;
      this.onChange(this.value);
    });
    body.createDiv({
      cls: "evolucion-plain-modal-hint",
      text: tr("Podés editar acá: se sincroniza con las columnas · Esc para cerrar"),
    });
    const actions = body.createDiv({ cls: "evolucion-plain-modal-actions" });
    const copyBtn = actions.createEl("button", { cls: "mod-cta", text: tr("Copiar todo") });
    copyBtn.addEventListener("click", () => {
      void (async () => {
        const ok = await copyText(this.value);
        if (!ok) {
          new Notice(tr("No se pudo copiar automáticamente. Seleccioná el texto y copialo a mano."), 5000);
          return;
        }
        copyBtn.setText(tr("¡Copiado!"));
        new Notice(tr("Texto plano copiado."));
        window.setTimeout(() => copyBtn.setText(tr("Copiar todo")), 1500);
      })();
    });
    window.setTimeout(() => area.focus(), 0);
  }

  onClose(): void {
    this.contentEl.empty();
    this.onCloseCallback?.();
  }
}

export class ExportAllModal extends Modal {
  private text: string;

  constructor(app: App, text: string) {
    super(app);
    this.text = text;
  }

  onOpen(): void {
    this.titleEl.setText(tr("Exportar todas las camas"));
    this.modalEl.addClass("evolucion-export-modal");
    const body = this.contentEl.createDiv({ cls: "evolucion-export-body" });
    body.createDiv({
      cls: "evolucion-export-sub",
      text: tr("Todas las camas con evolución procesada, una debajo de la otra. Copiá todo, compartí o mandá por WhatsApp."),
    });
    const area = body.createEl("textarea", {
      cls: "evolucion-export-text",
      attr: { spellcheck: "false", "aria-label": tr("Todas las camas") },
    });
    area.value = this.text;
    area.readOnly = true;

    const actions = body.createDiv({ cls: "evolucion-export-actions" });
    const copyBtn = actions.createEl("button", { cls: "mod-cta", text: tr("Copiar todo") });
    const waBtn = actions.createEl("button", {
      cls: "evolucion-wa-btn",
      attr: { type: "button", title: tr("Compartir todas las camas por WhatsApp") },
    });
    waBtn.appendChild(whatsappIconSvg());
    waBtn.createSpan({ text: "WhatsApp" });
    const shareBtn = actions.createEl("button", { text: tr("Compartir") });
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      shareBtn.addClass("evolucion-hidden");
    }

    copyBtn.addEventListener("click", () => {
      void (async () => {
        const ok = await copyText(this.text);
        if (!ok) {
          new Notice(tr("No se pudo copiar automáticamente. Seleccioná el texto y copialo a mano."), 5000);
          return;
        }
        copyBtn.setText(tr("¡Copiado!"));
        new Notice("Copiado.");
        window.setTimeout(() => copyBtn.setText(tr("Copiar todo")), 1500);
      })();
    });

    waBtn.addEventListener("click", () => {
      void (async () => {
        const text = whatsAppDashes(this.text.trim());
        if (!text) return;
        if (text.length > WHATSAPP_TEXT_LIMIT) {
          if (await shareTextNative(text, "Evoluciones")) return;
          const copied = await copyText(text);
          new Notice(longTextNotice(copied), 7000);
          return;
        }
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
      })();
    });

    shareBtn.addEventListener("click", () => {
      void (async () => {
        try {
          await navigator.share({ title: "Evoluciones", text: this.text });
        } catch (error) {
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            new Notice(tr("No se pudo abrir el menú de compartir."), 4000);
          }
        }
      })();
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}


export class RemoteConsentModal extends Modal {
  private host: string;
  private onDecision: (accepted: boolean) => void;
  private decided = false;

  constructor(app: App, host: string, onDecision: (accepted: boolean) => void) {
    super(app);
    this.host = host;
    this.onDecision = onDecision;
  }

  onOpen(): void {
    this.titleEl.setText(tr("Enviar datos clínicos a un proveedor remoto"));
    this.modalEl.addClass("evolucion-bed-modal");
    this.contentEl.createEl("p", {
      cls: "evolucion-confirm-text",
      text: tf("Vas a enviar el texto clínico y las imágenes a {host}.", { host: this.host }),
    });
    this.contentEl.createEl("p", {
      cls: "evolucion-confirm-text",
      text: tr(
        "Puede incluir datos identificables del paciente. Verificá que tu institución lo permite y revisá la política de privacidad del proveedor. Para que los datos no salgan de tu equipo, elegí Ollama local en Ajustes.",
      ),
    });
    const row = this.contentEl.createDiv({ cls: "evolucion-bed-modal-actions" });
    const cancel = row.createEl("button", { text: tr("Cancelar") });
    const confirm = row.createEl("button", {
      cls: "mod-cta",
      text: tr("Entendido, enviar"),
    });
    cancel.addEventListener("click", () => this.close());
    confirm.addEventListener("click", () => {
      this.decided = true;
      this.close();
      this.onDecision(true);
    });
    cancel.focus();
  }

  onClose(): void {
    const accepted = this.decided;
    this.contentEl.empty();
    if (!accepted) this.onDecision(false);
  }
}
