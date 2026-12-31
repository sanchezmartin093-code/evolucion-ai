import { describe, expect, it } from "vitest";
import {
  ScrollCollapseController,
  autoGrowHeight,
  isEditableElement,
  isNarrowPanelWidth,
} from "../src/interaction";

describe("ScrollCollapseController", () => {
  it("collapses only after scrolling down past the threshold and enough scrollable content", () => {
    const c = new ScrollCollapseController({ cooldownMs: 100 });
    expect(c.handle(10, 1000, 500, 0)).toBe(false); // below collapseAfter
    expect(c.handle(20, 1000, 500, 50)).toBe(false); // below collapseAfter
    expect(c.handle(60, 1000, 500, 100)).toBe(true); // down, scrollable 500
    expect(c.isCollapsed).toBe(true);
  });

  it("collapses on a slow continuous drag (2–4px per frame) by accumulating direction", () => {
    const c = new ScrollCollapseController({
      collapseAfter: 12,
      expandAt: 4,
      hysteresis: 12,
      expandHysteresis: 24,
      minScrollable: 24,
    });
    let collapsed = false;
    for (let top = 2; top <= 30; top += 2) {
      collapsed = c.handle(top, 1000, 400, top * 10);
    }
    expect(collapsed).toBe(true);
    expect(c.isCollapsed).toBe(true);
  });

  it("does not collapse when there is little content to scroll", () => {
    const c = new ScrollCollapseController({ minScrollable: 100 });
    expect(c.handle(80, 550, 500, 0)).toBe(false); // scrollable 50 < 100
  });

  it("requires hysteresis so tiny jitters do not toggle", () => {
    const c = new ScrollCollapseController({ cooldownMs: 0, hysteresis: 8, collapseAfter: 32 });
    expect(c.handle(60, 1000, 300, 0)).toBe(true);
    expect(c.handle(65, 1000, 300, 10)).toBe(true);
    expect(c.handle(58, 1000, 300, 20)).toBe(true); // -7 is below the 8px hysteresis
    expect(c.handle(40, 1000, 300, 30)).toBe(false); // real upward movement expands
  });

  it("expands on upward scroll or near the top, with a cooldown against clamp events", () => {
    const c = new ScrollCollapseController({ cooldownMs: 100, hysteresis: 8, expandAt: 16 });
    expect(c.handle(140, 1000, 300, 0)).toBe(true);
    // Clamp event right after collapse (layout grew and scrollTop reset to 0) is swallowed.
    expect(c.handle(0, 1000, 300, 30)).toBe(true);
    // After cooldown, a real upward movement expands.
    expect(c.handle(40, 1000, 500, 200)).toBe(true); // delta positive from lastTop 0 -> stays collapsed
    expect(c.handle(10, 1000, 500, 400)).toBe(false);
    expect(c.isCollapsed).toBe(false);
  });

  it("restores immediately while typing / keyboard is open and ignores scrolling then", () => {
    const c = new ScrollCollapseController({ cooldownMs: 100 });
    expect(c.handle(140, 1000, 300, 0)).toBe(true);
    expect(c.handle(200, 1000, 300, 50, true)).toBe(false); // focused field -> expands
    expect(c.handle(260, 1000, 300, 400, true)).toBe(false); // still blocked
    expect(c.handle(300, 1000, 300, 800, false)).toBe(true); // resumes after focus lost
  });

  it("reset() expands and clears state", () => {
    const c = new ScrollCollapseController();
    expect(c.handle(140, 1000, 300, 0)).toBe(true);
    c.reset();
    expect(c.isCollapsed).toBe(false);
    expect(c.handle(20, 1000, 300, 500)).toBe(false);
  });
});

describe("interaction helpers", () => {
  it("recognizes editable elements", () => {
    expect(isEditableElement({ tagName: "TEXTAREA" })).toBe(true);
    expect(isEditableElement({ tagName: "INPUT", type: "text" })).toBe(true);
    expect(isEditableElement({ tagName: "INPUT", type: "button" })).toBe(false);
    expect(isEditableElement({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(isEditableElement({ tagName: "DIV", getAttribute: () => "true" })).toBe(true);
    expect(isEditableElement({ tagName: "BUTTON" })).toBe(false);
    expect(isEditableElement(null)).toBe(false);
  });

  it("uses the 760px mobile breakpoint", () => {
    expect(isNarrowPanelWidth(360)).toBe(true);
    expect(isNarrowPanelWidth(760)).toBe(true);
    expect(isNarrowPanelWidth(761)).toBe(false);
    expect(isNarrowPanelWidth(1440)).toBe(false);
  });

  it("computes auto-grow heights and protects the empty input placeholder", () => {
    expect(autoGrowHeight(40)).toBe(40);
    expect(autoGrowHeight(10)).toBe(24);
    expect(autoGrowHeight(10, { isMainInput: true, isEmpty: true })).toBe(112);
    expect(autoGrowHeight(586, { isMainInput: true, isEmpty: false })).toBe(586);
    expect(autoGrowHeight(10, { isMainInput: true, isEmpty: false })).toBe(24);
  });
});
