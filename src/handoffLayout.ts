import { setIcon } from "obsidian";
import { tr } from "./i18n";

type OrientationWithLock = {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
};

function setButtonContent(button: HTMLButtonElement, icon: string, text: string): void {
  button.empty();
  if (icon) setIcon(button, icon);
  button.createSpan({ text });
}

export interface HandoffLayoutHost {
  shellEl: HTMLElement;
  contentEl: HTMLElement;
  fullscreenBtn: HTMLButtonElement;
  rotateBtn: HTMLButtonElement;
  setCollapsed(collapsed: boolean): void;
  clearStatus(): void;
  onLayoutChange(): void;
}

/**
 * Fullscreen + rotate state machine for the handoff sheet. Extracted from HandoffView so the
 * view keeps only event wiring; handles browser fullscreen fallback, orientation lock and
 * automatic un-rotation when the viewport becomes landscape.
 */
export class HandoffLayoutController {
  private fullscreen = false;
  private rotated = false;

  constructor(private readonly host: HandoffLayoutHost) {}

  isFullscreen(): boolean {
    return this.fullscreen;
  }

  isRotated(): boolean {
    return this.rotated;
  }

  toggleFullscreen(): void {
    if (this.fullscreen) this.exitFullscreen();
    else void this.enterFullscreen();
  }

  exitIfFullscreen(): void {
    if (this.fullscreen) this.exitFullscreen();
  }

  toggleRotate(): void {
    if (!this.fullscreen) return;
    this.rotated = !this.rotated;
    this.host.shellEl.classList.toggle("is-rotated", this.rotated);
    setButtonContent(this.host.rotateBtn, "rotate-cw", this.rotated ? tr("Normal") : tr("Girar"));
    try {
      if (this.rotated) this.orientationApi()?.unlock?.();
      else void this.orientationApi()?.lock?.("landscape")?.catch(() => undefined);
    } catch {
      // ignore
    }
    this.host.onLayoutChange();
  }

  updateRotateVisibility(): void {
    const portrait = window.innerHeight > window.innerWidth;
    this.host.rotateBtn?.classList.toggle("evolucion-hidden", !(this.fullscreen && portrait));
  }

  handleResize(): void {
    if (!this.fullscreen) return;
    if (this.rotated && window.innerWidth > window.innerHeight) {
      this.rotated = false;
      this.host.shellEl.classList.remove("is-rotated");
      setButtonContent(this.host.rotateBtn, "rotate-cw", tr("Girar"));
    }
    this.updateRotateVisibility();
    this.host.onLayoutChange();
  }

  /** Called on document fullscreenchange: leaving browser fullscreen with Back/Esc restores normal view. */
  handleFullscreenChange(): void {
    if (this.fullscreen && !document.fullscreenElement && !this.rotated) {
      this.fullscreen = false;
      this.host.shellEl.classList.remove("is-fullscreen");
      this.host.contentEl.removeClass("is-handoff-expanded");
      setButtonContent(this.host.fullscreenBtn, "maximize-2", tr("Ampliar"));
      this.updateRotateVisibility();
      this.host.onLayoutChange();
    }
  }

  /** Best-effort cleanup on close/back: exits browser fullscreen and unlocks orientation. */
  exitQuietly(): void {
    try {
      if (document.fullscreenElement) void document.exitFullscreen?.();
    } catch {
      // ignore
    }
    try {
      this.orientationApi()?.unlock?.();
    } catch {
      // ignore
    }
  }

  private orientationApi(): OrientationWithLock | undefined {
    if (typeof screen === "undefined") return undefined;
    return screen.orientation as unknown as OrientationWithLock | undefined;
  }

  private async enterFullscreen(): Promise<void> {
    this.host.setCollapsed(false);
    this.fullscreen = true;
    this.host.shellEl.classList.add("is-fullscreen");
    this.host.contentEl.addClass("is-handoff-expanded");
    setButtonContent(this.host.fullscreenBtn, "minimize-2", "Salir");
    this.updateRotateVisibility();
    try {
      const el = this.host.shellEl as HTMLElement & { requestFullscreen?: () => Promise<void> };
      if (el.requestFullscreen) await el.requestFullscreen();
    } catch {
      // El overlay fixed ya ocupa toda la pantalla aunque el navegador no permita fullscreen.
    }
    try {
      void this.orientationApi()?.lock?.("landscape")?.catch(() => undefined);
    } catch {
      // ignore
    }
    this.host.clearStatus();
    this.host.onLayoutChange();
  }

  private exitFullscreen(): void {
    this.host.setCollapsed(false);
    this.fullscreen = false;
    this.rotated = false;
    this.host.shellEl.classList.remove("is-fullscreen", "is-rotated");
    this.host.contentEl.removeClass("is-handoff-expanded");
    setButtonContent(this.host.fullscreenBtn, "maximize-2", tr("Ampliar"));
    this.updateRotateVisibility();
    this.exitQuietly();
    this.host.onLayoutChange();
  }
}
