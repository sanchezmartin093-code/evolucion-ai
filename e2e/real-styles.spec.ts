import { expect, test, type Page } from "@playwright/test";

const REAL = "http://127.0.0.1:8124";
const isMobile = (page: Page): boolean => (page.viewportSize()?.width ?? 0) <= 600;

test.describe("styles.css real (fixture sin mockup)", () => {
  test("vista principal móvil: sticky único, barra al pie sobre navbar y táctiles", async ({ page }) => {
    test.skip(!isMobile(page), "solo móvil");
    for (const theme of ["dark", "light"]) {
      await page.goto(`${REAL}/e2e/real-styles-fixture.html?mobile=1&theme=${theme}`);
      const viewport = page.viewportSize()!;
      const navbar = (await page.locator("#navbar").boundingBox())!;
      const bar = page.locator("#mobileBar");
      await expect(bar).toBeVisible();
      // Keyboard focus ring is visible.
      await page.keyboard.press("Tab");
      const focusStyle = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) return null;
        const cs = getComputedStyle(el);
        return { outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth };
      });
      expect(focusStyle).not.toBeNull();
      expect(focusStyle!.outlineStyle).toBe("solid");
      expect(focusStyle!.outlineWidth).toBe("2px");
      // WCAG AA contrast for normal text in both dark and light themes.
      const contrasts = await page.evaluate(() => {
        const parse = (value: string): [number, number, number, number] => {
          const nums = value.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 1];
          return [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0, nums[3] ?? 1];
        };
        const lum = ([r, g, b]: number[]): number => {
          const f = (v: number) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const effectiveBg = (el: Element): [number, number, number, number] => {
          let node: Element | null = el;
          while (node) {
            const bg = parse(getComputedStyle(node).backgroundColor);
            if (bg[3] > 0.5) return bg;
            node = node.parentElement;
          }
          return [255, 255, 255, 1];
        };
        const ratioFor = (selector: string): number | null => {
          const el = document.querySelector(selector);
          if (!el) return null;
          const fg = parse(getComputedStyle(el).color);
          const bg = effectiveBg(el);
          const l1 = lum(fg);
          const l2 = lum(bg);
          const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
          return (hi + 0.05) / (lo + 0.05);
        };
        return {
          title: ratioFor(".evolucion-col-title"),
          counter: ratioFor(".evolucion-counter"),
          status: ratioFor("#status"),
        };
      });
      for (const [name, ratio] of Object.entries(contrasts)) {
        expect(ratio, `contraste ${name} (${theme})`).not.toBeNull();
        expect(ratio!, `contraste ${name} (${theme})`).toBeGreaterThanOrEqual(4.5);
      }
      await page.locator("#shell").evaluate((el) => el.classList.add("is-topbar-collapsed"));
      await expect(page.locator("#topbar")).toHaveCSS("opacity", "0");
      await page.locator("#shell").evaluate((el) => el.classList.remove("is-topbar-collapsed"));
      await expect(page.locator("#topbar")).toHaveCSS("opacity", "1");
      await page.locator("#view").evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await page.waitForTimeout(80);
      const topbar = (await page.locator("#topbar").boundingBox())!;
      expect(topbar.y, `topbar sticky (${theme})`).toBeLessThanOrEqual(1);
      expect(topbar.y).toBeGreaterThanOrEqual(-1);
      const nav = (await page.locator(".evolucion-nav").boundingBox())!;
      expect(nav.y).toBeGreaterThan(topbar.y);
      expect(nav.y + nav.height).toBeLessThanOrEqual(topbar.y + topbar.height + 1);
      const barBox = (await bar.boundingBox())!;
      expect(barBox.y + barBox.height, `barra sobre navbar (${theme})`).toBeLessThanOrEqual(navbar.y + 1);
      expect(barBox.y).toBeGreaterThan(0);
      for (const id of ["#barCopy", "#barShorten", "#barWa", "#barMail", "#barHandoff"]) {
        const box = (await page.locator(id).boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(43.5);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
        const hit = await page.evaluate(
          ([x, y, sel]) => {
            const el = document.elementFromPoint(x, y);
            const target = document.querySelector(sel);
            return Boolean(el && target && (el === target || target.contains(el)));
          },
          [box.x + box.width / 2, box.y + box.height / 2, id] as const,
        );
        expect(hit, `${id} clicable (${theme})`).toBe(true);
      }
      await page.locator("#shell").evaluate((el) => (el as HTMLElement).dataset.stage = "cargar");
      for (const id of ["#barAttach", "#barProcess"]) {
        const box = (await page.locator(id).boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(40);
      }
      await page.locator("#shell").evaluate((el) => (el as HTMLElement).dataset.stage = "resultado");
      await page.locator("#view").evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await page.waitForTimeout(60);
      for (const sel of [".evolucion-bed", ".evolucion-nav-btn", ".evolucion-icon-btn"]) {
        const h = (await page.locator(sel).first().boundingBox())!.height;
        expect(h, `${sel} táctil (${theme})`).toBeGreaterThanOrEqual(43.5);
      }
      await expect(page.locator("#inputWrap")).toBeHidden();
      // Recorrida / Pendientes panes switch by stage on mobile.
      await page.locator("#shell").evaluate((el) => ((el as HTMLElement).dataset.stage = "recorrida"));
      await expect(page.locator("#recorridaPane")).toBeVisible();
      await expect(page.locator("#pendientesPane")).toBeHidden();
      await expect(page.locator("#output")).toBeHidden();
      await expect(page.locator("#inputWrap")).toBeHidden();
      await page.locator("#shell").evaluate((el) => ((el as HTMLElement).dataset.stage = "pendientes"));
      await expect(page.locator("#pendientesPane")).toBeVisible();
      await expect(page.locator("#recorridaPane")).toBeHidden();
      for (const sel of ["#pendingInput", "#pendingAdd", ".evolucion-pending-tag", ".evolucion-pending-check", ".evolucion-pending-remove"]) {
        const h = (await page.locator(sel).first().boundingBox())!.height;
        expect(h, `${sel} táctil (${theme})`).toBeGreaterThanOrEqual(43.5);
      }
      const pendingOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );
      expect(pendingOverflow, `sin scroll horizontal en Pendientes (${theme})`).toBe(true);
      // Datos: the previous-evolutions input is a small boxed field that scrolls inside.
      await page.locator("#shell").evaluate((el) => ((el as HTMLElement).dataset.stage = "cargar"));
      await expect(page.locator("#prevBox")).toBeVisible();
      const prev = await page.locator("#input").evaluate((el) => {
        const ta = el as HTMLTextAreaElement;
        const cs = getComputedStyle(ta);
        return {
          height: ta.getBoundingClientRect().height,
          overflowY: cs.overflowY,
          border: cs.borderTopWidth,
          scrollHeight: ta.scrollHeight,
          clientHeight: ta.clientHeight,
        };
      });
      expect(prev.border).toBe("1px");
      expect(prev.overflowY).toBe("auto");
      expect(prev.height).toBeGreaterThanOrEqual(120);
      expect(prev.height).toBeLessThanOrEqual(191);
      expect(prev.scrollHeight).toBeGreaterThan(prev.clientHeight);
      for (const sel of ["#inputPasteBtn", "#inputCopyBtn", "#introExampleBtn"]) {
        const h = (await page.locator(sel).boundingBox())!.height;
        expect(h, `${sel} táctil (${theme})`).toBeGreaterThanOrEqual(43.5);
      }
      await page.locator("#shell").evaluate((el) => ((el as HTMLElement).dataset.stage = "resultado"));
      await page.locator("#status").scrollIntoViewIfNeeded();
      await expect(page.locator("#status")).toHaveAttribute("role", "status");
      await expect(page.locator("#status")).toHaveAttribute("aria-live", "polite");
      await expect(page.locator("#output")).toBeVisible();
      await expect(page.locator("#status")).toBeVisible();
      await expect(page.locator(".evolucion-col .evolucion-copy").first()).toBeHidden();
      await expect(page.locator(".evolucion-col-text").first()).toHaveCSS("font-size", "16px");
      await expect(page.locator("#mobileBar")).toHaveCSS("position", "sticky");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );
      expect(overflow, `sin scroll horizontal de página (${theme})`).toBe(true);
      const lastBottom = await page.evaluate(() => {
        const col = document.querySelector(".evolucion-col");
        const rect = col!.getBoundingClientRect();
        const barEl = document.querySelector("#mobileBar")!.getBoundingClientRect();
        return { colBottom: rect.bottom, barTop: barEl.top };
      });
      expect(lastBottom.colBottom).toBeLessThanOrEqual(lastBottom.barTop + 1);
    }
  });

  test("vista principal escritorio: columnas visibles y sin barra móvil", async ({ page }) => {
    test.skip(isMobile(page), "solo escritorio");
    await page.goto(`${REAL}/e2e/real-styles-fixture.html?theme=light`);
    await expect(page.locator("#mobileBar")).toBeHidden();
    await expect(page.locator(".evolucion-nav")).toBeHidden();
    await expect(page.locator(".evolucion-col .evolucion-copy").first()).toBeVisible();
    await expect(page.locator("#topbar")).toHaveCSS("display", "contents");
    const cols = await page.locator(".evolucion-col").evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().top),
    );
    expect(Math.abs(cols[0] - cols[1])).toBeLessThanOrEqual(2);
    expect(Math.abs(cols[1] - cols[2])).toBeLessThanOrEqual(2);
  });

  test("Entrega de guardia real: móvil compacta y Ampliar/Girar sin container atrapado", async ({ page }) => {
    test.skip(!isMobile(page), "solo móvil");
    await page.goto(`${REAL}/e2e/real-styles-handoff-fixture.html`);
    const viewport = page.viewportSize()!;
    const navbar = (await page.locator("#navbar").boundingBox())!;
    await expect(page.locator("#title")).toBeHidden();
    await expect(page.locator("#filter")).toHaveCSS("font-size", "16px");
    for (const sel of ["#back", "#refresh", "#full", "#filter", "#gen", "#morebtn"]) {
      const box = (await page.locator(sel).boundingBox())!;
      expect(box.height, `${sel} táctil`).toBeGreaterThanOrEqual(43.5);
    }
    await expect(page.locator("#morebtn")).toBeVisible();
    await expect(page.locator("#regen")).toBeHidden();
    const scrollBox = (await page.locator("#scroll").boundingBox())!;
    expect(scrollBox.y + scrollBox.height).toBeLessThanOrEqual(navbar.y + 1);
    const th = page.locator(".evolucion-handoff-th").first();
    await expect(th).toHaveCSS("font-size", "11px");
    await expect(page.locator("#root")).toHaveCSS("container-type", "inline-size");
    await page.locator("#shell").evaluate((el) => el.classList.add("is-collapsed"));
    await expect(page.locator(".evolucion-handoff-bar")).toBeHidden();
    await expect(page.locator(".evolucion-handoff-restore")).toBeVisible();
    const scrollCollapsed = (await page.locator("#scroll").boundingBox())!;
    expect(scrollCollapsed.height).toBeGreaterThan(scrollBox.height + 40);
    await page.locator("#shell").evaluate((el) => el.classList.remove("is-collapsed"));
    await expect(page.locator(".evolucion-handoff-bar")).toBeVisible();
    await expect(page.locator(".evolucion-handoff-restore")).toBeHidden();

    // Ampliar + Girar: el root deja de ser container y la hoja ocupa el viewport girado.
    await page.evaluate(() => {
      document.querySelector("#root")!.classList.add("is-handoff-expanded");
      document.querySelector("#shell")!.classList.add("is-fullscreen", "is-rotated");
      document.querySelector("#rotate")!.classList.remove("evolucion-hidden");
    });
    await expect(page.locator("#root")).toHaveCSS("container-type", "normal");
    const shell = (await page.locator("#shell").boundingBox())!;
    expect(Math.abs(shell.width - viewport.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(shell.height - viewport.height)).toBeLessThanOrEqual(2);
    await expect(page.locator("#filter")).not.toHaveCSS("font-size", "16px");
    const fullTh = page.locator(".evolucion-handoff-th").first();
    expect(parseFloat(await fullTh.evaluate((el) => getComputedStyle(el).fontSize))).toBeLessThan(10);
    await expect(page.locator("#morebtn")).toBeHidden();
    await expect(page.locator("#regen")).toBeVisible();
    const rotatedSmall = await page.evaluate(() => {
      const root = document.querySelector("#shell")!;
      const out: Array<{ id: string; w: number; h: number }> = [];
      for (const el of Array.from(root.querySelectorAll<HTMLElement>("button, input, select, textarea"))) {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (r.width <= 0 || r.height <= 0 || cs.display === "none" || cs.visibility === "hidden") continue;
        if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
        const minSide = Math.min(r.width, r.height);
        if (minSide < 35.5) out.push({ id: el.id || el.className, w: Math.round(r.width), h: Math.round(r.height) });
      }
      return out;
    });
    expect(rotatedSmall, "controles táctiles en Entrega girada (styles.css real)").toEqual([]);
  });
});
