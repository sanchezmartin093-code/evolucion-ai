export interface ScrollCollapseOptions {
  /** Minimum scrollTop before the chrome may collapse. */
  collapseAfter?: number;
  /** At or below this scrollTop the chrome is always expanded. */
  expandAt?: number;
  /** Minimum accumulated scroll delta (px) required to collapse. */
  hysteresis?: number;
  /** Minimum accumulated upward delta (px) required to expand again. */
  expandHysteresis?: number;
  /** Ignore further changes for this long after a transition (also swallows layout clamp events). */
  cooldownMs?: number;
  /** Do not collapse unless the container is scrollable by at least this many pixels. */
  minScrollable?: number;
}

/**
 * Small, pure state machine for collapsing sticky chrome on scroll.
 * It prevents flapping (cooldown + hysteresis), ignores short content and
 * restores immediately while the user is typing (keyboard open / field focused).
 */
export class ScrollCollapseController {
  private readonly collapseAfter: number;
  private readonly expandAt: number;
  private readonly hysteresis: number;
  private readonly expandHysteresis: number;
  private readonly cooldownMs: number;
  private readonly minScrollable: number;
  private collapsed = false;
  private lastTop = 0;
  /** Scroll position where the current directional gesture started. */
  private anchorTop = 0;
  private cooldownUntil = 0;

  constructor(options: ScrollCollapseOptions = {}) {
    this.collapseAfter = options.collapseAfter ?? 32;
    this.expandAt = options.expandAt ?? 16;
    this.hysteresis = options.hysteresis ?? 8;
    this.expandHysteresis = options.expandHysteresis ?? this.hysteresis;
    this.cooldownMs = options.cooldownMs ?? 160;
    this.minScrollable = options.minScrollable ?? 40;
  }

  get isCollapsed(): boolean {
    return this.collapsed;
  }

  /** Clears state (e.g. after the user taps the restore control or opens fullscreen). */
  reset(): void {
    this.collapsed = false;
    this.lastTop = 0;
    this.anchorTop = 0;
    this.cooldownUntil = 0;
  }

  /**
   * Feed a scroll sample. Returns the resulting collapsed state.
   * `blocked` should be true while an editable field is focused (keyboard open).
   *
   * Distance is accumulated from the start of the current scroll direction so a slow
   * drag (2–4px per frame) collapses reliably instead of being reset every frame.
   */
  handle(
    top: number,
    scrollHeight: number,
    clientHeight: number,
    now: number,
    blocked = false,
  ): boolean {
    const safeTop = Math.max(0, top);
    if (blocked) {
      this.lastTop = safeTop;
      this.anchorTop = safeTop;
      if (this.collapsed) {
        this.collapsed = false;
        this.cooldownUntil = now + this.cooldownMs;
      }
      return this.collapsed;
    }
    if (now < this.cooldownUntil) {
      this.lastTop = safeTop;
      this.anchorTop = safeTop;
      return this.collapsed;
    }
    const scrollable = scrollHeight - clientHeight;
    const delta = safeTop - this.lastTop;
    if (!this.collapsed) {
      if (delta < 0) {
        this.anchorTop = safeTop;
      } else if (delta > 0 && this.lastTop < this.anchorTop) {
        this.anchorTop = this.lastTop;
      } else if (delta <= 0 && this.anchorTop === this.lastTop) {
        this.anchorTop = safeTop;
      }
      const travelled = safeTop - this.anchorTop;
      if (
        scrollable >= this.minScrollable &&
        safeTop > this.collapseAfter &&
        travelled >= this.hysteresis
      ) {
        this.collapsed = true;
        this.anchorTop = safeTop;
        this.cooldownUntil = now + this.cooldownMs;
      }
    } else {
      if (delta > 0) {
        this.anchorTop = safeTop;
      }
      const travelledUp = this.anchorTop - safeTop;
      if (travelledUp >= this.expandHysteresis || safeTop <= this.expandAt) {
        this.collapsed = false;
        this.cooldownUntil = now + this.cooldownMs;
      }
    }
    this.lastTop = safeTop;
    return this.collapsed;
  }
}

/** True for text inputs/textareas/contenteditable elements (typing / virtual keyboard). */
export function isEditableElement(element: unknown): boolean {
  if (!element || typeof element !== "object") return false;
  const el = element as {
    tagName?: string;
    type?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
  };
  if (el.isContentEditable) return true;
  const tag = (el.tagName ?? "").toUpperCase();
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") {
    const type = (el.type ?? "text").toLowerCase();
    return !["button", "submit", "checkbox", "radio", "file", "range", "color", "reset"].includes(type);
  }
  const editable = el.getAttribute?.("contenteditable");
  return editable === "" || editable === "true";
}

/** Mobile reading-mode panel breakpoint shared with the CSS container query. */
export function isNarrowPanelWidth(width: number): boolean {
  return width <= 760;
}

/** Height for an auto-growing textarea; empty main input keeps room for its placeholder. */
export function autoGrowHeight(
  scrollHeight: number,
  options: { isMainInput?: boolean; isEmpty?: boolean; minHeight?: number; emptyInputHeight?: number } = {},
): number {
  const minHeight = options.minHeight ?? 24;
  const emptyInputHeight = options.emptyInputHeight ?? 112;
  const floor = options.isMainInput && options.isEmpty ? emptyInputHeight : minHeight;
  return Math.max(scrollHeight, floor);
}
