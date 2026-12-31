import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

const isMobile = (page: Page): boolean => (page.viewportSize()?.width ?? 0) <= 600;

const DX_COL = '.evolucion-col[data-column="diagnostico"]';
const EVO_COL = '.evolucion-col[data-column="evolucion"]';
const PLAN_COL = '.evolucion-col[data-column="plan"]';

async function clickVisible(page: Page, selectors: string[]): Promise<void> {
  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    if (await locator.isVisible().catch(() => false)) {
      await locator.click();
      return;
    }
  }
  throw new Error(`Ningún selector visible: ${selectors.join(", ")}`);
}

async function processActive(page: Page): Promise<void> {
  await clickVisible(page, ["#processBtn"]);
  await expect(page.locator("#toast")).toContainText("Evolución lista.", { timeout: 8_000 });
}

async function showTab(
  page: Page,
  nav: "entrada" | "recorrida" | "pendientes" | "diagnostico" | "evolucion" | "plan" | "todo",
): Promise<void> {
  const tab = page.locator(`.evolucion-nav-btn[data-nav="${nav}"]`);
  if (await tab.isVisible().catch(() => false)) await tab.click();
}

async function openMenu(page: Page): Promise<void> {
  await page.locator("#menuBtn").click();
  await expect(page.locator("#mockMenu")).toBeVisible();
}

async function enableAdvanced(page: Page): Promise<void> {
  await openMenu(page);
  await page.locator(".mock-menu-item", { hasText: "Modo avanzado" }).click();
  await expect(page.locator("#shell")).toHaveClass(/is-advanced/);
}

async function pickMenu(page: Page, label: string): Promise<void> {
  await page.locator(".mock-menu-item", { hasText: label }).first().click();
}

async function openHandoff(page: Page): Promise<void> {
  await clickVisible(page, ["#handoffBtn"]);
  await expect(page.locator("#handoffMock")).toBeVisible();
  await expect(page.locator(".hm-row").first()).toBeVisible();
}

async function openHandoffMore(page: Page): Promise<void> {
  if (!(await page.locator("#handoffMockMoreMenu").isVisible().catch(() => false))) {
    await page.locator("#handoffMockMore").click();
  }
  await expect(page.locator("#handoffMockMoreMenu")).toBeVisible();
}

async function handoffGeometry(page: Page) {
  return page.evaluate(() => {
    const headRow = document.querySelector(".hm-head") as HTMLElement;
    const row = document.querySelector(".hm-row") as HTMLElement;
    // offsetLeft/offsetWidth miden el layout sin transformaciones CSS, así que
    // sirven igual con la hoja normal y con la hoja rotada (Ampliar).
    const absLeft = (el: HTMLElement): number => {
      let x = 0;
      let node: HTMLElement | null = el;
      while (node) {
        x += node.offsetLeft;
        node = node.offsetParent as HTMLElement | null;
      }
      return x;
    };
    const metrics = (el: HTMLElement) => ({
      left: absLeft(el),
      right: absLeft(el) + el.offsetWidth,
      width: el.offsetWidth,
      height: el.offsetHeight,
    });
    const ths = [...headRow.querySelectorAll("th")].map((th) => metrics(th as HTMLElement));
    const tds = [...row.querySelectorAll("td")].map((td) => metrics(td as HTMLElement));
    const resizers = [...document.querySelectorAll(".hm-resizer")].map((el) => {
      const node = el as HTMLElement;
      return absLeft(node) + node.offsetWidth / 2;
    });
    return {
      theadDisplay: getComputedStyle(headRow).display,
      thDisplays: [...headRow.querySelectorAll("th")].map((th) => getComputedStyle(th).display),
      ths,
      tds,
      resizers,
    };
  });
}

async function expectColumnsAligned(page: Page): Promise<void> {
  const geo = await handoffGeometry(page);
  expect(geo.theadDisplay).toBe("table-row");
  expect(geo.thDisplays.every((d) => d === "table-cell")).toBe(true);
  expect(geo.ths).toHaveLength(6);
  expect(geo.tds).toHaveLength(6);
  for (let i = 0; i < 6; i++) {
    expect(Math.abs(geo.ths[i].left - geo.tds[i].left), `col ${i} left`).toBeLessThanOrEqual(1.5);
    expect(Math.abs(geo.ths[i].right - geo.tds[i].right), `col ${i} right`).toBeLessThanOrEqual(1.5);
    expect(geo.ths[i].width, `col ${i} width`).toBeGreaterThan(30);
    expect(geo.ths[i].height, `col ${i} height`).toBeLessThan(90);
    if (i < 5) {
      expect(Math.abs(geo.resizers[i] - geo.ths[i].right), `resizer ${i}`).toBeLessThanOrEqual(2.5);
      expect(geo.ths[i].right).toBeLessThanOrEqual(geo.ths[i + 1].left + 1);
    }
  }
}

async function readClipboard(page: Page): Promise<string> {
  return page.evaluate(async () => {
    try {
      return await Promise.race([
        navigator.clipboard.readText(),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error("readText timeout")), 1500),
        ),
      ]);
    } catch (error) {
      return `ERROR:${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

function readStoredZip(buffer: Buffer): Record<string, string> {
  let eocd = buffer.length - 22;
  while (eocd >= 0 && buffer.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  expect(eocd).toBeGreaterThanOrEqual(0);
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const files: Record<string, string> = {};
  for (let index = 0; index < count; index++) {
    expect(buffer.readUInt32LE(offset)).toBe(0x02014b50);
    const method = buffer.readUInt16LE(offset + 10);
    expect(method).toBe(0);
    const compSize = buffer.readUInt32LE(offset + 20);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLen).toString("utf8");
    expect(buffer.readUInt32LE(localOffset)).toBe(0x04034b50);
    const localNameLen = buffer.readUInt16LE(localOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLen + localExtraLen;
    files[name] = buffer.subarray(start, start + compSize).toString("utf8");
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const pageErrors = new WeakMap<Page, string[]>();

test.describe("Evolución AI — E2E (mock del plugin)", () => {
  test.beforeEach(async ({ page }) => {
    const errors: string[] = [];
    pageErrors.set(page, errors);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/panel.html");
    await expect(page).toHaveTitle(/Evolución AI/);
    if (await page.locator("#onboardingMock").isVisible().catch(() => false)) {
      await page.locator("#onbClose").click();
      await expect(page.locator("#onboardingMock")).toBeHidden();
    }
  });

  test.afterEach(async ({ page }) => {
    expect(pageErrors.get(page) ?? [], "sin errores de JavaScript en la página").toEqual([]);
  });

  test("carga inicial: camas, entrada y barra de acciones utilizable", async ({ page }) => {
    await expect(page.locator("#bedsTabs .evolucion-bed")).toHaveCount(4); // C1, C2, C3, + Cama
    await expect(page.locator("#bedsTabs .evolucion-bed.is-active")).toContainText("C1");
    await expect(page.locator("#input")).not.toHaveValue("");
    await expect(page.locator("#patientInput")).not.toHaveValue("");
    await expect(page.locator("#status")).toHaveAttribute("role", "status");
    await expect(page.locator("#status")).toHaveAttribute("aria-live", "polite");
    await expect(page.locator("#progress")).toHaveAttribute("role", "progressbar");

    if (isMobile(page)) {
      const viewport = page.viewportSize()!;
      await expect(page.locator("#mobileBar")).toHaveCount(0);
      const topbar = (await page.locator(".evolucion-topbar").boundingBox())!;
      expect(topbar.y).toBeLessThanOrEqual(60);
      await expect(page.locator("#barPaste")).toHaveCount(0);
      await expect(page.locator("#pasteBtn")).toHaveCount(0);
      const buttons = ["#processBtn", "#handoffBtn"];
      for (const id of buttons) {
        const btn = page.locator(id);
        await btn.scrollIntoViewIfNeeded();
        await expect(btn).toBeVisible();
        const box = (await btn.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
        expect(box.height).toBeGreaterThanOrEqual(40);
        const hit = await page.evaluate(
          ([x, y, sel]) => {
            const el = document.elementFromPoint(x, y);
            const target = document.querySelector(sel);
            return Boolean(el && target && (el === target || target.contains(el)));
          },
          [box.x + box.width / 2, box.y + box.height / 2, id] as const,
        );
        expect(hit, `${id} debe ser clicable (no tapado por la navbar de Obsidian)`).toBe(true);
      }
      await expect(page.locator("#barAttach")).toHaveCount(0);
      await expect(page.locator("#mobileModelBtn")).toHaveCount(0);
      await expect(page.locator("#quickModel")).toHaveCount(0);
      await expect(page.locator("#quickTemplate")).toHaveCount(0);
      await expect(page.locator("#quickHandoff")).toHaveCount(0);
      await expect(page.locator("#menuBtn")).toBeVisible();
      for (const sel of [".evolucion-bed", ".evolucion-nav-btn"]) {
        const h = (await page.locator(sel).first().boundingBox())!.height;
        expect(h, `${sel} táctil`).toBeGreaterThanOrEqual(36);
      }
    } else {
      await expect(page.locator("#mobileModelBtn")).toHaveCount(0);
      await expect(page.locator("#mobileBar")).toHaveCount(0);
      await expect(page.locator("#processBtn")).toBeVisible();
      await expect(page.locator("#handoffBtn")).toBeVisible();
      await expect(page.locator("#menuBtn")).toBeVisible();
      await expect(page.locator("#quickModel")).toHaveCount(0);
      await expect(page.locator("#quickTemplate")).toHaveCount(0);
      await expect(page.locator("#quickHandoff")).toHaveCount(0);
      await expect(page.locator("#processAllBtn")).toBeHidden();
      await expect(page.locator("#exportAllBtn")).toBeHidden();
      await expect(page.locator("#limitsBtn")).toBeHidden();
    }
  });

  test("interfaz en inglés (?lang=en): controles, menú, procesar y entrega", async ({ page }) => {
    await page.goto("/panel.html?lang=en");
    await expect(page.locator('.evolucion-nav-btn[data-nav="entrada"]')).toContainText("Data");
    await expect(page.locator('.evolucion-nav-btn[data-nav="evolucion"]')).toContainText("EVO");
    await expect(page.locator('.evolucion-nav-btn[data-nav="todo"]')).toContainText("Send");
    await expect(page.locator("#barAttach")).toHaveCount(0);
    await expect(page.locator("#attachBtn")).toHaveCount(0);
    await expect(page.locator("#mobileBar")).toHaveCount(0);
    await expect(page.locator("#handoffBtn")).toHaveText("Ward handoff");
    await expect(page.locator("#introExampleBtn")).toHaveText("Load example");
    await expect(page.locator("#inputPasteBtn")).toHaveText("Paste");
    await expect(page.locator("#inputCopyBtn")).toHaveText("Copy");
    await expect(page.locator('.evolucion-nav-btn[data-nav="recorrida"]')).toHaveText("Ward round");
    await expect(page.locator('.evolucion-nav-btn[data-nav="pendientes"]')).toHaveText("Pending");
    await expect(page.locator(".evolucion-heading")).toHaveText("PREVIOUS EVOLUTIONS");

    await clickVisible(page, ["#processBtn"]);
    await expect(page.locator("#toast")).toContainText("Evolution ready.", { timeout: 8_000 });
    await expect(page.locator(`${DX_COL} .evolucion-col-title`)).toHaveText("Diagnosis");
    await expect(page.locator(`${EVO_COL} .evolucion-col-title`)).toHaveText("Evolution");
    await expect(page.locator(`${PLAN_COL} .evolucion-col-title`)).toHaveText("Plan");
    await showTab(page, "todo");
    await expect(page.locator("#expandPlain")).toHaveCount(0);
    await expect(page.locator("#barShare")).toHaveCount(0);

    await page.locator("#menuBtn").click();
    const menu = page.locator("#mockMenu");
    await expect(menu).toBeVisible();
    for (const label of ["Process pending", "Rename bed", "Plugin settings (model and template)", "Advanced mode"]) {
      await expect(menu).toContainText(label);
    }
    await page.keyboard.press("Escape");

    await clickVisible(page, ["#handoffBtn"]);
    await expect(page.locator("#handoffMock")).toBeVisible();
    await expect(page.locator(".hm-head th")).toHaveText([
      "Bed",
      "Affiliation data",
      "Diagnoses",
      "Treatment",
      "Laboratory",
      "Plans",
    ]);
    await expect(page.locator("#handoffMockBack")).toHaveAttribute("aria-label", "Back to Evolución AI");
    await expect(page.locator("#handoffMockFull")).toHaveText("Fullscreen");
    await expect(page.locator("#handoffMockWord")).toHaveText("Word");
    await expect(page.locator("#handoffMockUndo")).toHaveAttribute("aria-label", "Undo");
    await expect(page.locator("#handoffMockRedo")).toHaveAttribute("aria-label", "Redo");
    await expect(page.locator(".hm-open").first()).toHaveText("Open →");
    await openHandoffMore(page);
    await expect(page.locator("#handoffMockMoreMenu")).toContainText("Regenerate all");
    await expect(page.locator("#handoffMockMoreMenu")).toContainText("Copy");
    await expect(page.locator("#handoffMockMoreMenu")).toContainText("Note");
    await page.keyboard.press("Escape");
  });

  test("procesar cama activa llena las tres columnas y navegación por pestañas", async ({ page }) => {
    await processActive(page);
    await expect(page.locator(`${DX_COL} textarea`)).toHaveValue(/INFARTO AGUDO DE MIOCARDIO/);
    await expect(page.locator(`${EVO_COL} textarea`)).toHaveValue(/HEMODINÁMICO/);
    await expect(page.locator(`${PLAN_COL} textarea`)).toHaveValue(/ANTIAGREGACIÓN DUAL/);
    await expect(page.locator(`${PLAN_COL} textarea`)).not.toHaveValue(/STENT|TAC CONTROL 16\/12 CON MEJORÍA|HEPARINA SUSPENDIDA/);
    await expect(page.locator(`${EVO_COL} .evolucion-counter`)).toContainText("caracteres");

    if (isMobile(page)) {
      await expect(page.locator('.evolucion-nav-btn[data-nav="evolucion"]')).toHaveClass(/is-active/);
      await showTab(page, "diagnostico");
      await expect(page.locator(DX_COL)).toBeVisible();
      await expect(page.locator(EVO_COL)).toBeHidden();
      await showTab(page, "plan");
      await expect(page.locator(PLAN_COL)).toBeVisible();
      await expect(page.locator(DX_COL)).toBeHidden();
    } else {
      await expect(page.locator(DX_COL)).toBeVisible();
      await expect(page.locator(EVO_COL)).toBeVisible();
      await expect(page.locator(PLAN_COL)).toBeVisible();
    }
  });

  test("texto plano editable sincroniza columnas y paciente", async ({ page }) => {
    await processActive(page);
    await showTab(page, "todo");
    const plain = page.locator("#plainText");
    await expect(plain).toBeVisible();
    await expect(page.locator("#plainNoteLink")).toHaveText("PÉREZ, JUAN");
    await plain.fill(
      "PACIENTE: PRUEBA, UNO\nDIAGNÓSTICO\n- TEST DX\n\nEVOLUCIÓN\n- TEST EVO\n\nPLAN\n- TEST PLAN",
    );
    await expect(page.locator(`${DX_COL} textarea`)).toHaveValue("- TEST DX");
    await expect(page.locator(`${EVO_COL} textarea`)).toHaveValue("- TEST EVO");
    await expect(page.locator(`${PLAN_COL} textarea`)).toHaveValue("- TEST PLAN");
    await expect(page.locator("#patientInput")).toHaveValue("PRUEBA, UNO");
    await expect(page.locator("#expandPlain")).toHaveCount(0);
  });

  test("copiar columna y copiar todo usan el portapapeles", async ({ page }) => {
    await processActive(page);
    await showTab(page, "diagnostico");
    await page.locator(`${DX_COL} .evolucion-copy`).click();
    await expect(page.locator(`${DX_COL} .evolucion-copy`)).toHaveText("Copiado ✓");
    await expect.poll(() => readClipboard(page), { timeout: 4000 }).toContain("INFARTO AGUDO DE MIOCARDIO");

    await showTab(page, "todo");
    await clickVisible(page, ["#copyPlain"]);
    await expect.poll(() => readClipboard(page), { timeout: 4000 }).toContain("EVOLUCIÓN");
  });

  test("camas: agregar, renombrar y borrar con confirmación", async ({ page }) => {
    await page.locator(".evolucion-bed-add").click();
    await expect(page.locator("#bedsTabs .evolucion-bed.is-active")).toContainText("C4");
    await page.locator("#patientInput").fill("TEST PACIENTE");
    await page.locator("#input").fill("16/12: evolución de prueba para la cama nueva.");

    await openMenu(page);
    await expect(page.locator(".mock-menu-item", { hasText: "Exportar todo" })).toHaveCount(0);
    await expect(page.locator(".mock-menu-item", { hasText: "Mover a la izquierda" })).toHaveCount(0);
    await pickMenu(page, "Renombrar cama");
    await expect(page.locator("#renameMock")).toBeVisible();
    await page.locator("#renameInput").fill("UTI 1");
    await page.locator("#renameOk").click();
    await expect(page.locator("#bedsTabs .evolucion-bed.is-active")).toContainText("UTI 1");

    await enableAdvanced(page);
    await expect(page.locator(".mock-menu-item", { hasText: "Mover a la izquierda" })).toHaveCount(0);
    await openMenu(page);
    await pickMenu(page, "Borrar cama");
    await expect(page.locator("#confirmMock")).toBeVisible();
    await page.locator("#confirmOk").click();
    await expect(page.locator("#bedsTabs .evolucion-bed")).toHaveCount(4);
    await expect(page.locator("#bedsTabs")).not.toContainText("UTI 1");
  });

  test("nuevo día pasa las columnas a la entrada y limpia la cama", async ({ page }) => {
    await processActive(page);
    await page.locator("#newDayBtn").click();
    await expect(page.locator("#input")).toHaveValue(/EVOLUCIÓN PREVIA/);
    await expect(page.locator(`${DX_COL} textarea`)).toHaveValue("");
    await expect(page.locator(`${EVO_COL} textarea`)).toHaveValue("");
    await expect(page.locator("#input")).toBeVisible();
  });

  test("procesar pendientes y exportar todas las camas", async ({ page }) => {
    await processActive(page);
    await openMenu(page);
    await expect(page.locator(".mock-menu-item", { hasText: "Exportar todo" })).toHaveCount(0);
    await page.locator(".mock-menu-item", { hasText: "Modo avanzado" }).click();
    await expect(page.locator("#shell")).toHaveClass(/is-advanced/);
    await page.locator("#exportAllBtn").click();
    await expect(page.locator("#exportAll")).toBeVisible();
    const all = await page.locator("#exportAllText").inputValue();
    expect(all).toContain("=== C1 ===");
    expect(all).toContain("DIAGNÓSTICO");
    await page.locator("#exportAll [data-close-export]").last().click();
    await expect(page.locator("#exportAll")).toBeHidden();

    await page.locator("#bedsTabs .evolucion-bed").nth(1).click();
    await showTab(page, "entrada");
    await page.locator("#input").fill("16/12: nuevo dato para la cama 2, vuelve a quedar pendiente.");
    await page.locator("#processAllBtn").click();
    await expect(page.locator("#toast")).toContainText("Procesadas 1 de 1 camas.", { timeout: 8_000 });
  });

  test("límites de texto: superar el límite marca la columna y habilita Acortar", async ({ page }) => {
    await enableAdvanced(page);
    await page.locator("#limitsBtn").click();
    await expect(page.locator("#limitsPanel")).toHaveClass(/is-open/);
    await page.locator('.evolucion-limit-row[data-key="diagnostico"] .evolucion-limit-input').fill("10");

    await processActive(page);
    await expect(page.locator(`${DX_COL} .evolucion-counter`)).toContainText("SOBRAN");
    await expect(page.locator(`${DX_COL}`)).toHaveClass(/is-over/);
    await expect(page.locator("#shortenBtn")).toBeVisible();
  });

  test("Acortar reduce la evolución cuando excede el límite", async ({ page }) => {
    await processActive(page);
    const evo = page.locator(`${EVO_COL} textarea`);
    const longText = await evo.inputValue();
    await expect(page.locator(EVO_COL)).toHaveClass(/is-over/);
    await clickVisible(page, ["#shortenBtn"]);
    await expect(page.locator("#status")).toBeVisible();
    await expect(page.locator("#status")).toContainText("Acortando");
    await expect(page.locator("#toast")).toContainText("Acortado.", { timeout: 5_000 });
    const shortText = await evo.inputValue();
    expect(shortText.length).toBeLessThan(longText.length);
    expect(shortText).toContain("NEUROLÓGICO");
  });

  test("sin API key (?nokey=1): banner visible y aviso de ajustes", async ({ page }) => {
    await page.goto("/panel.html?nokey=1");
    await expect(page.locator("#keyBanner")).toBeVisible();
    await page.locator("#keyBtn").click();
    await expect(page.locator("#toast")).toContainText("Ajustes → Evolución AI");
    await openMenu(page);
    await expect(page.locator("#mockMenu")).not.toContainText("Configurar API key");
    await expect(page.locator("#mockMenu")).toContainText("Primeros pasos");
    await expect(page.locator("#mockMenu")).toContainText("Ajustes del plugin (modelo y plantilla)");
    await page.keyboard.press("Escape");
  });

  test("compartir nativo simulado (?share=1): botón Compartir visible y hoja del sistema", async ({ page }) => {
    await page.goto("/panel.html?share=1");
    await processActive(page);
    await showTab(page, "todo");
    await expect(page.locator("#sharePlain")).toBeVisible();
    await page.locator("#sharePlain").click();
    await expect(page.locator("#toast")).toContainText("abriría la hoja de compartir");
    await enableAdvanced(page);
    await page.locator("#exportAllBtn").click();
    await expect(page.locator("#exportAllShare")).toBeVisible();
  });

  test("detener la cola de procesamiento deja el resumen de lo procesado", async ({ page }) => {
    await page.locator("#bedsTabs .evolucion-bed").nth(1).click();
    await showTab(page, "entrada");
    await page.locator("#input").fill("16/12: dato nuevo de C2 para dejar la cola pendiente.");
    await page.locator("#bedsTabs .evolucion-bed").nth(2).click();
    await showTab(page, "entrada");
    await page.locator("#input").fill("16/12: dato nuevo de C3 para dejar la cola pendiente.");
    await openMenu(page);
    await pickMenu(page, "Procesar pendientes");
    await expect(page.locator("#status")).toContainText("Procesando");
    await clickVisible(page, ["#stopInline"]);
    await expect(page.locator("#toast")).toContainText("Detenida por pedido.", { timeout: 8_000 });
    await expect(page.locator("#toast")).toContainText("Procesadas 1 de 2 camas.");
  });

  test("Entrega de guardia: pantalla completa, tabla alineada y sin colapso del encabezado", async ({ page }) => {
    await openHandoff(page);
    const viewport = page.viewportSize()!;
    const card = await page.locator(".handoff-mock-card").boundingBox();
    expect(Math.abs(card!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(card!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(card!.width - viewport.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(card!.height - viewport.height)).toBeLessThanOrEqual(1);
    await expect(page.locator(".handoff-mock-card")).toHaveCSS("border-radius", "0px");

    await expectColumnsAligned(page);
    await expect(page.locator(".hm-row")).toHaveCount(3);
    const headers = page.locator(".hm-head th");
    await expect(headers).toHaveText([
      "Cama",
      "Datos de afiliación",
      "Diagnósticos",
      "Tratamiento",
      "Laboratorio",
      "Planes",
    ]);
    await expect(headers.first()).toHaveCSS("text-transform", "uppercase");
    const firstPlanes = page.locator('.hm-row').first().locator('.hm-field[data-field="planes"] .hm-cell');
    await expect(firstPlanes).toHaveValue(/ANTIAGREGACIÓN DUAL/);
    await expect(firstPlanes).not.toHaveValue(/INFARTO AGUDO DE MIOCARDIO/);
    await expect(firstPlanes).not.toHaveValue(/NEUMONÍA EN LÓBULO/);

    await page.locator("#handoffMockBack").click();
    await expect(page.locator("#handoffMock")).toBeHidden();
    await expect(page.locator("#shell")).toBeVisible();
  });

  test("Entrega de guardia: una sola barra con acciones clave y menú ⋯", async ({ page }) => {
    await openHandoff(page);
    const viewport = page.viewportSize()!;
    const visibleIds = [
      "#handoffMockBack",
      "#handoffMockGen",
      "#handoffMockWord",
      "#handoffMockFontDown",
      "#handoffMockFontUp",
      "#handoffMockWa",
      "#handoffMockMore",
    ];
    const boxes = [];
    for (const id of visibleIds) {
      await expect(page.locator(id)).toBeVisible();
      const box = (await page.locator(id).boundingBox())!;
      boxes.push(box);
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
      expect(hit, `${id} debe ser clicable`).toBe(true);
    }
    for (let i = 0; i < boxes.length; i++) {
      expect(Math.abs(boxes[i].y - boxes[0].y)).toBeLessThanOrEqual(6);
      if (i > 0) expect(boxes[i].x).toBeGreaterThanOrEqual(boxes[i - 1].x + boxes[i - 1].width - 1);
    }
    for (const hiddenId of [
      "#handoffMockUndo",
      "#handoffMockRedo",
      "#handoffMockRefresh",
      "#handoffMockFull",
      "#handoffMockCopy",
      "#handoffMockNote",
      "#handoffMockFont",
    ]) {
      await expect(page.locator(hiddenId)).toBeHidden();
    }

    await openHandoffMore(page);
    for (const id of ["#handoffMockUndo", "#handoffMockRedo", "#handoffMockRefresh", "#handoffMockFull", "#handoffMockCopy", "#handoffMockNote", "#handoffMockFont"]) {
      await expect(page.locator(id)).toBeVisible();
      const box = (await page.locator(id).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
    }
    await page.locator("#handoffMockFont").selectOption(isMobile(page) ? "16" : "18");
    await expect(page.locator(".hm-cell").first()).toHaveCSS("font-size", isMobile(page) ? "16px" : "18px");
    await page.locator(".handoff-mock-date").click();
    await expect(page.locator("#handoffMockMoreMenu")).toBeHidden();
  });

  test("Entrega de guardia: deshacer/rehacer, generar, actualizar y ampliar", async ({ page }) => {
    await openHandoff(page);
    const firstDiagnosis = page.locator(".hm-row").first().locator(".hm-cell").nth(1);
    const originalDiagnosis = await firstDiagnosis.inputValue();
    await firstDiagnosis.fill(originalDiagnosis + "\n- DIAGNÓSTICO EDITADO XYZ");
    await openHandoffMore(page);
    await expect(page.locator("#handoffMockUndo")).toBeEnabled();
    await expect(page.locator("#handoffMockRedo")).toBeDisabled();
    await page.locator("#handoffMockUndo").click();
    await expect(firstDiagnosis).toHaveValue(originalDiagnosis);
    await openHandoffMore(page);
    await expect(page.locator("#handoffMockRedo")).toBeEnabled();
    await page.locator("#handoffMockRedo").click();
    await expect(firstDiagnosis).toHaveValue(originalDiagnosis + "\n- DIAGNÓSTICO EDITADO XYZ");
    await openHandoffMore(page);
    await page.locator("#handoffMockUndo").click();
    await expect(firstDiagnosis).toHaveValue(originalDiagnosis);
    await expect(page.locator(".hm-row:visible")).toHaveCount(3);

    await openHandoffMore(page);
    await page.locator("#handoffMockRefresh").click();
    await expect(page.locator("#toast")).toContainText("Camas actualizadas.");
    await page.locator("#handoffMockGen").click();
    await expect(page.locator("#toast")).toContainText("Entrega generada (demo): 3 camas.", { timeout: 5_000 });
    await expect(page.locator("#handoffMock")).toBeVisible();
    await expect(page.locator(".hm-row")).toHaveCount(3);
    await openHandoffMore(page);
    await page.locator("#handoffMockRegen").click();
    await expect(page.locator("#toast")).toContainText("Entrega regenerada (demo): 3 camas.");
    await expect(page.locator("#handoffMockMoreMenu")).toBeHidden();

    await openHandoffMore(page);
    await openHandoffMore(page);
    await page.locator("#handoffMockFull").click();
    await expect(page.locator("#handoffMock")).toHaveClass(/is-rotated/);
    await expect(page.locator("#handoffMockFull")).toHaveText("Normal");
    await expectColumnsAligned(page);
    await openHandoffMore(page);
    await openHandoffMore(page);
    await page.locator("#handoffMockFull").click();
    await expect(page.locator("#handoffMock")).not.toHaveClass(/is-rotated/);
    await expect(page.locator("#handoffMockFull")).toHaveText("Ampliar");
    await expectColumnsAligned(page);
  });

  test("Entrega de guardia: botón Ir abre ese paciente en Evolución AI", async ({ page }) => {
    await openHandoff(page);
    await expect(page.locator(".hm-reg-row")).toHaveCount(0);
    await expect(page.locator(".hm-open")).toHaveCount(3);
    await page.locator(".hm-open").nth(1).click();
    await expect(page.locator("#handoffMock")).toBeHidden();
    await expect(page.locator("#bedsTabs .evolucion-bed.is-active")).toContainText("C2");
    await expect(page.locator("#patientInput")).toHaveValue(/GÓMEZ, ANA/);
    await expect(page.locator('#shell')).toHaveAttribute("data-stage", "resultado");
    if (isMobile(page)) {
      await expect(page.locator('.evolucion-nav-btn[data-nav="evolucion"]')).toHaveClass(/is-active/);
      await expect(page.locator(`${EVO_COL} textarea`)).toHaveValue(/VASOACTIVO SUSPENDIDO/);
    } else {
      await expect(page.locator(`${DX_COL} textarea`)).toHaveValue(/SEPSIS DE ORIGEN ABDOMINAL/);
    }
    await expect(page.locator("#toast")).toContainText("Abriendo C2");
    await openHandoff(page);
    await page.locator(".hm-open").first().click();
    await expect(page.locator("#handoffMock")).toBeHidden();
    await expect(page.locator("#bedsTabs .evolucion-bed.is-active")).toContainText("C1");
  });

  test("Entrega de guardia: columnas redimensionables mantienen alineación", async ({ page }) => {
    await openHandoff(page);
    const before = await handoffGeometry(page);
    const handle = await page.locator('.hm-resizer[data-col="0"]').boundingBox();
    const startX = handle!.x + handle!.width / 2;
    const startY = handle!.y + handle!.height / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 40, startY, { steps: 6 });
    await page.mouse.up();

    const after = await handoffGeometry(page);
    expect(after.ths[0].width).toBeGreaterThan(before.ths[0].width + 25);
    await expectColumnsAligned(page);

    await page.locator('.hm-resizer[data-col="0"]').dblclick();
    const reset = await handoffGeometry(page);
    expect(Math.abs(reset.ths[0].width - before.ths[0].width)).toBeLessThanOrEqual(2);
    await expectColumnsAligned(page);
  });

  test("Entrega de guardia: copiar, Nota .md, Word .docx y WhatsApp (largo y corto)", async ({ page }) => {
    await openHandoff(page);

    await openHandoffMore(page);
    await page.locator("#handoffMockCopy").click();
    await expect.poll(() => readClipboard(page), { timeout: 4000 }).toContain("ENTREGA DE GUARDIA");
    expect(await readClipboard(page)).toContain("PÉREZ, JUAN");
    await expect(page.locator("#toast")).toContainText("Entrega copiada");

    await openHandoffMore(page);
    const [noteDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#handoffMockNote").click(),
    ]);
    expect(noteDownload.suggestedFilename()).toBe("26-12-30 Entrega de guardia.md");
    const noteBody = fs.readFileSync((await noteDownload.path())!, "utf8");
    expect(noteBody).toContain("PÉREZ, JUAN");

    // Word: abre una vista previa con descarga, pestaña HTML y copia como alternativas.
    await page.locator("#handoffMockWord").click();
    await expect(page.locator("#wordMock")).toBeVisible();
    await expect(page.locator("#wordMockPreview")).toBeVisible();
    expect(await page.locator("#wordMockPreview").getAttribute("srcdoc")).toContain("ENTREGA DE GUARDIA — 30/12/2026");
    await expect(page.frameLocator("#wordMockPreview").locator("h1")).toContainText("ENTREGA DE GUARDIA — 30/12/2026");
    for (const id of ["#wordMockDownload", "#wordMockOpen", "#wordMockCopyHtml"]) {
      const box = (await page.locator(id).boundingBox())!;
      expect(box.height, id + " táctil").toBeGreaterThanOrEqual(36);
    }
    const [wordDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#wordMockDownload").click(),
    ]);
    expect(wordDownload.suggestedFilename()).toBe("26-12-30 Entrega de guardia.docx");
    const wordBuffer = fs.readFileSync((await wordDownload.path())!);
    expect(wordBuffer.subarray(0, 2).toString("latin1")).toBe("PK");
    const docx = readStoredZip(wordBuffer);
    expect(Object.keys(docx)).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "word/document.xml",
      "word/styles.xml",
      "word/_rels/document.xml.rels",
      "docProps/core.xml",
      "docProps/app.xml",
    ]);
    expect(docx["[Content_Types].xml"]).toContain(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
    );
    expect(docx["word/styles.xml"]).toContain('<w:style w:type="paragraph" w:default="1" w:styleId="Normal">');
    expect(docx["word/styles.xml"]).not.toContain('T("Normal")');
    const docXml = docx["word/document.xml"];
    expect(docXml).toContain("<w:tbl>");
    expect(docXml).toContain('<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>');
    expect(docXml).toContain('w:top="454" w:right="454" w:bottom="454" w:left="454"');
    expect(docXml).toContain("ENTREGA DE GUARDIA — 30/12/2026");
    expect(docXml).toContain("PÉREZ, JUAN (72 AÑOS)");
    expect(docXml).toContain("<w:tblHeader/>");
    expect(docXml.match(/<w:gridCol w:w="\d+"\/>/g)).toHaveLength(6);
    await expect(page.locator("#wordMockStatus")).toContainText("Descarga iniciada");
    const [wordPopup] = await Promise.all([
      page.waitForEvent("popup"),
      page.locator("#wordMockOpen").click(),
    ]);
    await wordPopup.waitForLoadState("domcontentloaded").catch(() => undefined);
    expect(wordPopup.url()).toMatch(/^blob:/);
    await expect(wordPopup.locator("h1")).toContainText("ENTREGA DE GUARDIA");
    await wordPopup.close();
    await page.keyboard.press("Escape");
    await expect(page.locator("#wordMock")).toBeHidden();

    await page.context().route("https://wa.me/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<html>wa</html>" }),
    );
    await page.context().route("https://api.whatsapp.com/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<html>wa</html>" }),
    );

    // Texto largo (> ~2.000 caracteres): no abre wa.me; copia y avisa.
    // (Las Planes ahora son concisas, así que forzamos un texto largo en una celda.)
    await page.locator(".hm-row").first().locator(".hm-cell").nth(4).evaluate((el) => {
      const area = el as HTMLTextAreaElement;
      area.value = "A".repeat(2200);
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.locator("#handoffMockWa").click();
    await expect(page.locator("#toast")).toContainText("supera ~2.000 caracteres");
    await expect.poll(() => readClipboard(page), { timeout: 4000 }).toContain("ENTREGA DE GUARDIA");

    // Texto corto: abre wa.me con guiones – y sin truncar.
    for (let r = 0; r < 3; r++) {
      const cells = page.locator(".hm-row").nth(r).locator(".hm-cell");
      if (r === 0) {
        await cells.nth(0).fill("PÉREZ, JUAN (72 AÑOS)\nCI: 1");
        await cells.nth(1).fill("- INFARTO AGUDO DE MIOCARDIO");
        await cells.nth(2).fill("- ASPIRINA");
        await cells.nth(4).fill("- ALTA");
      } else {
        await cells.nth(0).fill("PACIENTE " + (r + 1));
        await cells.nth(1).fill("- DX");
        await cells.nth(2).fill("- TRAT");
        await cells.nth(4).fill("- PLAN");
      }
    }
    const [popup] = await Promise.all([
      page.waitForEvent("popup", { timeout: 10_000 }),
      (async () => {
        await page.locator("#handoffMockWa").click();
      })(),
    ]);
    await page.waitForTimeout(150);
    const waUrl = popup.url();
    let waText: string;
    if (waUrl.startsWith("https://wa.me/")) {
      const parsed = new URL(waUrl);
      waText = parsed.searchParams.get("text") ?? "";
    } else {
      const parsed = new URL(waUrl);
      waText = parsed.searchParams.get("text") ?? "";
    }
    expect(waText.length).toBeGreaterThan(50);
    expect(waText).toContain("ENTREGA DE GUARDIA");
    expect(waText).toContain("PÉREZ, JUAN (72 AÑOS)");
    expect(waText).toContain("– INFARTO AGUDO DE MIOCARDIO");
    expect(waText).not.toContain("\n- INFARTO AGUDO DE MIOCARDIO");
    await popup.close();
  });

  test("móvil: bloque superior fijo y sin solapamientos al hacer scroll", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a móvil");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(260);
    // Al scrollear hacia abajo el bloque superior se colapsa.
    await expect(page.locator("#shell")).toHaveClass(/is-topbar-collapsed/);
    const collapsedTopbar = (await page.locator(".evolucion-topbar").boundingBox())!;
    expect(collapsedTopbar.y + collapsedTopbar.height).toBeLessThanOrEqual(0);
    await expect(page.locator("#mobileBar")).toHaveCount(0);

    // Al subir un poco, reaparece el bloque superior.
    await page.evaluate(() => window.scrollBy(0, -40));
    await page.waitForTimeout(260);
    await expect(page.locator("#shell")).not.toHaveClass(/is-topbar-collapsed/);
    const topbar = (await page.locator(".evolucion-topbar").boundingBox())!;
    expect(topbar.y).toBeGreaterThanOrEqual(-1);
    expect(topbar.y).toBeLessThanOrEqual(1);
    const navBox = (await page.locator(".evolucion-nav").boundingBox())!;
    expect(navBox.y).toBeGreaterThan(topbar.y);
    expect(navBox.y + navBox.height).toBeLessThanOrEqual(topbar.y + topbar.height + 1);
    for (const tab of ["DX", "EVO", "PLAN", "Enviar"]) {
      const box = (await page.locator(`.evolucion-nav-btn[data-nav="${tab === "DX" ? "diagnostico" : tab === "EVO" ? "evolucion" : tab === "PLAN" ? "plan" : "todo"}"]`).boundingBox())!;
      const hit = await page.evaluate(
        ([x, y]) => {
          const el = document.elementFromPoint(x, y);
          return el?.closest(".evolucion-nav-btn") !== null;
        },
        [box.x + box.width / 2, box.y + box.height / 2] as const,
      );
      expect(hit, `tab ${tab} visible y clicable`).toBe(true);
    }
  });

  test("móvil: caja compacta para evoluciones previas y resto embebido sin scroll interno", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a móvil");
    const styleOf = async (selector: string) =>
      page.evaluate((sel) => {
        const el = document.querySelector(sel) as HTMLTextAreaElement;
        const cs = getComputedStyle(el);
        return {
          border: cs.borderTopWidth,
          borderBottom: cs.borderBottomWidth,
          bg: cs.backgroundColor,
          radius: cs.borderTopLeftRadius,
          overflowY: cs.overflowY,
          clientH: el.clientHeight,
          scrollH: el.scrollHeight,
          height: el.getBoundingClientRect().height,
        };
      }, selector);
    // Datos: the previous-evolutions input is a small boxed field with its own scroll.
    const input = await styleOf("#input");
    expect(Number.parseFloat(input.border)).toBeGreaterThan(0);
    expect(Number.parseFloat(input.borderBottom)).toBeGreaterThan(0);
    expect(input.bg).not.toBe("rgba(0, 0, 0, 0)");
    expect(Number.parseFloat(input.radius)).toBeGreaterThan(0);
    expect(input.overflowY).toBe("auto");
    expect(input.height).toBeGreaterThanOrEqual(120);
    expect(input.height).toBeLessThanOrEqual(191);
    expect(input.scrollH).toBeGreaterThan(input.clientH);
    await expect(page.locator("#prevBox")).toBeVisible();
    await expect(page.locator("#prevBox #input")).toBeVisible();
    await expect(page.locator("#prevBox #inputPasteBtn")).toBeVisible();
    await expect(page.locator("#prevBox #inputCopyBtn")).toBeVisible();
    await expect(page.locator("#prevBox #introExampleBtn")).toBeVisible();
    await expect(page.locator("#inputPasteBtn")).toHaveText("Pegar");
    await expect(page.locator("#inputCopyBtn")).toHaveText("Copiar");
    await expect(page.locator(".evolucion-heading")).toBeVisible();
    await expect(page.locator(".evolucion-heading")).toHaveText("EVOLUCIONES PREVIAS");
    await expect(page.locator(".evolucion-sub")).toBeVisible();
    await expect(page.locator(".evolucion-sub")).toContainText(
      "Copiá y pegá acá los datos de las evoluciones previas o cargá los datos de las evoluciones previas.",
    );
    await expect(page.locator("#introExampleBtn")).toBeVisible();
    await expect(page.locator("#introExampleBtn")).toHaveText("Cargar ejemplo");
    await expect(page.locator("#input")).toHaveAttribute(
      "placeholder",
      "Copiá y pegá acá los datos de las evoluciones previas o cargá los datos de las evoluciones previas.",
    );

    await processActive(page);
    await expect(page.locator('.evolucion-col[data-column="evolucion"]')).toBeVisible();
    await expect(page.locator('.evolucion-col[data-column="evolucion"]')).toHaveCSS("border-top-width", "0px");
    await expect(page.locator('.evolucion-col[data-column="evolucion"]')).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect
      .poll(async () => {
        const s = await styleOf('.evolucion-col[data-column="evolucion"] .evolucion-col-text');
        return s.scrollH <= s.clientH + 2 && s.height > 150;
      })
      .toBe(true);
    const evo = await styleOf('.evolucion-col[data-column="evolucion"] .evolucion-col-text');
    expect(evo.border).toBe("0px");
    expect(evo.bg).toBe("rgba(0, 0, 0, 0)");
    expect(evo.radius).toBe("0px");
    expect(evo.overflowY).toBe("hidden");
    expect(evo.scrollH).toBeLessThanOrEqual(evo.clientH + 2);
    expect(evo.height).toBeGreaterThan(150);

    await showTab(page, "todo");
    await expect
      .poll(async () => {
        const s = await styleOf("#plainText");
        return s.scrollH <= s.clientH + 2 && s.height > 180;
      })
      .toBe(true);
    const plain = await styleOf("#plainText");
    expect(plain.border).toBe("0px");
    expect(plain.bg).toBe("rgba(0, 0, 0, 0)");
    expect(plain.overflowY).toBe("hidden");
    expect(plain.scrollH).toBeLessThanOrEqual(plain.clientH + 2);
    expect(plain.height).toBeGreaterThan(180);
  });

  test("Cargar ejemplo completa una cama vacía desde el botón de la entrada", async ({ page }) => {
    if (isMobile(page)) await page.locator(".evolucion-bed-add").click();
    else {
      // Desktop also creates a fresh empty bed to load the example into.
      await page.locator(".evolucion-bed-add").click();
    }
    await expect(page.locator("#input")).toHaveValue("");
    await expect(page.locator("#input")).toHaveAttribute("placeholder", /evoluciones previas/);
    await page.locator("#introExampleBtn").click();
    await expect(page.locator("#toast")).toContainText("Datos de ejemplo cargados.");
    await expect(page.locator("#input")).toHaveValue(/16\/12: TAC control/);
    await expect(page.locator("#patientInput")).toHaveValue(/PÉREZ, JUAN/);
    if (isMobile(page)) {
      const box = await page.locator("#input").evaluate((el) => {
        const textarea = el as HTMLTextAreaElement;
        return {
          height: textarea.getBoundingClientRect().height,
          scrollHeight: textarea.scrollHeight,
          clientHeight: textarea.clientHeight,
          overflowY: getComputedStyle(textarea).overflowY,
        };
      });
      expect(box.height).toBeGreaterThanOrEqual(120);
      expect(box.height).toBeLessThanOrEqual(191);
      expect(box.overflowY).toBe("auto");
      expect(box.scrollHeight).toBeGreaterThan(box.clientHeight);
    }
  });

  test("Datos: la caja de evoluciones previas copia, pega y carga ejemplo", async ({ page }) => {
    const initial = await page.locator("#input").inputValue();
    await page.locator("#inputCopyBtn").click();
    await expect.poll(() => readClipboard(page)).toBe(initial);
    await expect(page.locator("#inputCopyBtn")).toHaveText("¡Copiado!");
    await expect(page.locator("#inputCopyBtn")).toHaveText("Copiar", { timeout: 3000 });

    await page.evaluate(() => navigator.clipboard.writeText("16/12: línea pegada desde el portapapeles."));
    await page.locator("#inputPasteBtn").click();
    await expect(page.locator("#input")).toHaveValue(/Clopidogrel 75 mg\.\n16\/12: línea pegada desde el portapapeles\.$/);
    await expect(page.locator("#toast")).toContainText("Pegado ✓");

    // El botón Copiar ahora copia también lo pegado.
    await page.locator("#inputCopyBtn").click();
    await expect.poll(() => readClipboard(page)).toContain("línea pegada desde el portapapeles.");

    // Pegar con el campo vacío reemplaza sin dejar salto inicial.
    await page.locator("#input").fill("");
    await page.evaluate(() => navigator.clipboard.writeText("Nota única pegada."));
    await page.locator("#inputPasteBtn").click();
    await expect(page.locator("#input")).toHaveValue("Nota única pegada.");
    await expect(page.locator("#prevBox .evolucion-input")).toBeVisible();
  });

  test("Galería / Google Fotos agrega y quita imágenes en la cama activa", async ({ page }) => {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const thumbs = page.locator("#thumbs .evolucion-thumb");
    await expect(thumbs).toHaveCount(2);
    await expect(page.locator("#galleryBtn")).toHaveText("Cargar desde Google Fotos o galería");

    const chooserPromise = page.waitForEvent("filechooser");
    await page.locator("#galleryBtn").click();
    const chooser = await chooserPromise;
    await chooser.setFiles({ name: "estudio.png", mimeType: "image/png", buffer: png });

    await expect(thumbs).toHaveCount(3);
    await expect(thumbs.last().locator(".evolucion-thumb-name")).toHaveText("estudio.png");
    await expect(thumbs.last().locator("img")).toHaveAttribute("src", /^data:image\/png/);
    await expect(page.locator("#attachBtn")).toHaveCount(0);

    await thumbs.last().locator(".evolucion-thumb-remove").click();
    await expect(thumbs).toHaveCount(2);
    await expect(page.locator("#attachBtn")).toHaveCount(0);
  });

  test("Nuevo día visible en la barra superior pasa la evolución a la entrada", async ({ page }) => {
    await clickVisible(page, ["#processBtn"]);
    await expect(page.locator("#toast")).toContainText("Evolución lista.", { timeout: 8_000 });
    await page.locator("#newDayBtn").click();
    await expect(page.locator("#toast")).toContainText("Nuevo día");
    await expect(page.locator("#input")).toHaveValue(/EVOLUCIÓN PREVIA/);
  });

  test("camas: apretar y arrastrar reordena las pestañas", async ({ page }) => {
    const chips = page.locator("#bedsTabs .evolucion-bed:not(.evolucion-bed-add)");
    const before = await chips.allTextContents();
    expect(before.length).toBeGreaterThanOrEqual(2);
    if (isMobile(page)) {
      await page.evaluate(async () => {
        const list = Array.from(
          document.querySelectorAll<HTMLButtonElement>("#bedsTabs .evolucion-bed:not(.evolucion-bed-add)"),
        );
        const from = list[1];
        const to = list[0];
        const fromRect = from.getBoundingClientRect();
        const toRect = to.getBoundingClientRect();
        const y = fromRect.top + fromRect.height / 2;
        const startX = fromRect.left + fromRect.width / 2;
        const moveX = toRect.left + 4;
        const touchAt = (x: number): Touch =>
          new Touch({ identifier: 1, target: from, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y });
        from.dispatchEvent(
          new TouchEvent("touchstart", {
            bubbles: true,
            cancelable: true,
            touches: [touchAt(startX)],
            targetTouches: [touchAt(startX)],
            changedTouches: [touchAt(startX)],
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 350));
        document.dispatchEvent(
          new TouchEvent("touchmove", {
            bubbles: true,
            cancelable: true,
            touches: [touchAt(moveX)],
            targetTouches: [touchAt(moveX)],
            changedTouches: [touchAt(moveX)],
          }),
        );
        document.dispatchEvent(
          new TouchEvent("touchend", {
            bubbles: true,
            cancelable: true,
            touches: [],
            targetTouches: [],
            changedTouches: [touchAt(moveX)],
          }),
        );
      });
    } else {
      const first = (await chips.nth(0).boundingBox())!;
      const second = (await chips.nth(1).boundingBox())!;
      const y = second.y + second.height / 2;
      await page.mouse.move(second.x + second.width / 2, y);
      await page.mouse.down();
      await page.mouse.move(first.x + 4, y, { steps: 10 });
      await page.mouse.up();
    }
    const after = await chips.allTextContents();
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
    await expect(page.locator("#toast")).toContainText("Movida:");
  });

  test("Historial: versiones por cama, diff marcado como IA y deshacer", async ({ page }) => {
    await showTab(page, "diagnostico");
    await expect(page.locator("#historyBtn")).toContainText("Historial (1)");
    const dx = page.locator(`${DX_COL} textarea`);
    const original = await dx.inputValue();
    await dx.fill(`${original}\n- DX MANUAL`);
    await dx.blur();
    await expect(page.locator("#historyBtn")).toContainText("Historial (2)");
    await clickVisible(page, ["#processBtn"]);
    await expect(page.locator("#toast")).toContainText("Evolución lista.", { timeout: 8_000 });
    await expect(page.locator("#historyBtn")).toContainText("Historial (3)");
    await page.locator("#historyBtn").click();
    await expect(page.locator("#historyPanel")).toBeVisible();
    await expect(page.locator("#historyPanel .diff-line.is-add.is-ai").first()).toBeVisible();
    await page.locator("#undoBtn").click();
    await expect(page.locator("#toast")).toContainText("Versión restaurada.");
    await expect(dx).toHaveValue(/DX MANUAL/);
  });

  test("Modo revisión resalta datos sin respaldo en DX, EVO y PLAN", async ({ page }) => {
    while ((await page.locator("#thumbs .evolucion-thumb-remove").count()) > 0) {
      await page.locator("#thumbs .evolucion-thumb-remove").first().click();
    }
    await showTab(page, "diagnostico");
    const dx = page.locator(`${DX_COL} textarea`);
    const original = await dx.inputValue();
    await dx.fill(`${original}\n- TROPONINA 99.9`);
    await page.locator("#reviewModeBtn").click();
    await expect(page.locator("#reviewModeBtn")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(`${DX_COL} .evolucion-col-mirror`)).toBeVisible();
    await expect(page.locator(`${DX_COL} .evolucion-review-hit`).filter({ hasText: /99[.,]9/ }).first()).toBeVisible();
    await expect(page.locator(`${DX_COL}`)).toHaveClass(/has-ungrounded/);
    await expect(page.locator(`${DX_COL}`)).toHaveClass(/is-reviewing/);
  });

  test("Primeros pasos: guía de 3 pasos y costo estimado antes de procesar", async ({ page }) => {
    await expect(page.locator("#tokenChip")).toContainText("costo est. ≈ US$");
    await openMenu(page);
    await pickMenu(page, "Primeros pasos");
    await expect(page.locator("#onboardingMock")).toBeVisible();
    await expect(page.locator("#onbProgress")).toContainText("0 de 3 pasos");
    await page.locator("#onbConnect").click();
    await expect(page.locator("#onbStep1Status")).toContainText("Conexión OK");
    await page.locator("#onbExample").click();
    await expect(page.locator("#onbStep2Status")).toContainText("Ejemplo cargado");
    await page.locator("#onbOpen").click();
    await expect(page.locator("#onboardingMock")).toBeHidden();
    await expect(page.locator("#onbProgress")).toContainText("3 de 3 pasos");
  });

  test("Primeros pasos se abre solo la primera vez", async ({ page }) => {
    await page.evaluate(() => localStorage.removeItem("evolucion-onboarding-v1"));
    await page.goto("/panel.html");
    await expect(page.locator("#onboardingMock")).toBeVisible();
    await page.locator("#onbClose").click();
    await expect(page.locator("#onboardingMock")).toBeHidden();
    await page.reload();
    await expect(page.locator("#onboardingMock")).toBeHidden();
  });

  test("atajos de escritorio, indicador de guardado y doble clic para renombrar", async ({ page }) => {
    await page.locator("#input").fill("16/12: nota nueva para probar atajos y guardado.");
    await expect(page.locator("#saveChip")).toContainText("Guardado", { timeout: 3_000 });
    await page.locator("#bedsTabs .evolucion-bed").first().dblclick();
    await expect(page.locator("#renameMock")).toBeVisible();
    await page.locator("#renameCancel").click();
    await expect(page.locator("#renameMock")).toBeHidden();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Alt+r");
    await expect(page.locator("#reviewModeBtn")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Control+Enter");
    await expect(page.locator("#toast")).toContainText("Evolución lista.", { timeout: 8_000 });
  });

  test("Entrega: estimación de costo visible antes de generar", async ({ page }) => {
    await openHandoff(page);
    await expect(page.locator("#handoffMockCost")).toContainText("US$");
  });

  test("copiar con datos sin respaldo pide confirmación y activa Modo revisión", async ({ page }) => {
    while ((await page.locator("#thumbs .evolucion-thumb-remove").count()) > 0) {
      await page.locator("#thumbs .evolucion-thumb-remove").first().click();
    }
    await showTab(page, "diagnostico");
    const dx = page.locator(`${DX_COL} textarea`);
    await dx.fill(`${await dx.inputValue()}\n- TROPONINA 99.9`);
    await page.locator(`${DX_COL} .evolucion-copy`).click();
    await expect(page.locator("#confirmMock")).toBeVisible();
    await expect(page.locator("#confirmMock")).toContainText("Datos sin respaldo en el texto");
    await expect(page.locator("#reviewModeBtn")).toHaveAttribute("aria-pressed", "true");
    await page.locator("#confirmCancel").click();
  });

  test("Recorrida y pendientes hechos se agregan a la EVO al reprocesar y al texto completo", async ({ page }) => {
    const openExtra = async (tab: "recorrida" | "pendientes" | "entrada"): Promise<void> => {
      if (isMobile(page)) await showTab(page, tab);
    };
    const evo = page.locator('.evolucion-col[data-column="evolucion"] .evolucion-col-text');
    const evoText = async (): Promise<string> => evo.inputValue();
    const activeChip = page.locator("#bedsTabs .evolucion-bed.is-active");

    await openExtra("recorrida");
    await page.locator("#recorrida").fill("Agregar enoxaparina. Solicitar ecografía abdominal.");
    await openExtra("pendientes");
    await page.locator("#pendingInput").fill("Interconsulta cardiología");
    await page.locator("#pendingAdd").click();
    await page.locator("#pendingInput").fill("Pendiente sin hacer XYZ");
    await page.locator("#pendingInput").press("Enter");
    await page.locator("#pendingList .evolucion-pending-check").first().click();
    await expect(page.locator("#pendingCount")).toHaveText("1 de 2 hechos");

    await openExtra("entrada");
    await processActive(page);
    await expect(page.locator('.evolucion-col[data-column="evolucion"]')).toBeVisible();
    await expect.poll(evoText).toContain("RECORRIDA\nAgregar enoxaparina. Solicitar ecografía abdominal.");
    await expect.poll(evoText).toContain("PENDIENTES REALIZADOS\n- Interconsulta cardiología");
    expect(await evoText()).not.toContain("Pendiente sin hacer XYZ");
    await expect.poll(evoText).toMatch(/PENDIENTES REALIZADOS\n- Interconsulta cardiología\s*$/);
    await expect(activeChip).not.toHaveAttribute("data-status", "pending");
    await expect(page.locator("#staleBanner")).toBeHidden();

    // Full plain text / complete evolution includes the same blocks.
    await showTab(page, "todo");
    await expect(page.locator("#plainText")).toHaveValue(/RECORRIDA\nAGREGAR ENOXAPARINA\. SOLICITAR ECOGRAFÍA ABDOMINAL\./);
    await expect(page.locator("#plainText")).toHaveValue(/PENDIENTES REALIZADOS\n- INTERCONSULTA CARDIOLOGÍA/);
    await expect(page.locator("#plainText")).not.toHaveValue(/PENDIENTE SIN HACER XYZ/);

    // Change the extras: the bed becomes pending and the EVO is NOT updated live: the model must run again.
    await openExtra("pendientes");
    await page.locator("#pendingList .evolucion-pending-check").first().click();
    await expect(page.locator("#pendingCount")).toHaveText("0 de 2 hechos");
    await openExtra("recorrida");
    await page.locator("#recorrida").fill("Ronda: ajustar diurético y controlar peso.");
    await openExtra("diagnostico"); // any result tab shows the EVO column on mobile; go back to EVO below
    if (isMobile(page)) await showTab(page, "evolucion");
    expect(await evoText()).toContain("Agregar enoxaparina");
    expect(await evoText()).toContain("Interconsulta cardiología");
    // Aviso local: la evolución está desactualizada y no se envió nada a la IA por editar.
    await expect(page.locator("#staleBanner")).toBeVisible();
    await expect(page.locator("#staleBanner")).toContainText("desactualizada");
    await expect(page.locator("#staleBanner")).toContainText("No se envió nada a la IA");

    // Explicitly update with AI: the model rerun updates the EVO (no done pendientes + new recorrida).
    await page.locator("#staleUpdateBtn").click();
    await expect(page.locator("#staleBanner")).toBeHidden();
    await expect.poll(evoText).toContain("RECORRIDA\nRonda: ajustar diurético y controlar peso.");
    await expect.poll(evoText).not.toContain("Solicitar ecografía abdominal");
    await expect.poll(evoText).not.toContain("Interconsulta cardiología");
    await expect.poll(evoText).not.toContain("PENDIENTES REALIZADOS");
    expect(((await evoText()).match(/RECORRIDA/g) || []).length).toBe(1);

    // Mark the other pending as done and reprocess: only the done one appears.
    await openExtra("pendientes");
    await page.locator("#pendingList .evolucion-pending-check").nth(1).click();
    await expect(page.locator("#pendingCount")).toHaveText("1 de 2 hechos");
    await expect(page.locator("#staleBanner")).toBeVisible();
    await page.locator("#staleUpdateBtn").click();
    await expect.poll(evoText).toContain("PENDIENTES REALIZADOS\n- Pendiente sin hacer XYZ");
    await expect.poll(evoText).not.toContain("Interconsulta cardiología");
    await expect(page.locator("#staleBanner")).toBeHidden();

    // The complete plain text reflects the latest rerun.
    await showTab(page, "todo");
    await expect(page.locator("#plainText")).toHaveValue(/RECORRIDA\nRONDA: AJUSTAR DIURÉTICO Y CONTROLAR PESO\./);
    await expect(page.locator("#plainText")).toHaveValue(/PENDIENTES REALIZADOS\n- PENDIENTE SIN HACER XYZ/);
    await expect(page.locator("#plainText")).not.toHaveValue(/SOLICITAR ECOGRAFÍA ABDOMINAL/);
    await expect(page.locator("#plainText")).not.toHaveValue(/INTERCONSULTA CARDIOLOGÍA/);
  });

  test("Incluir/ocultar en la EVO al reprocesar, y Planes conciso con pendientes hechos en la Entrega", async ({ page }) => {
    const openExtra = async (tab: "recorrida" | "pendientes" | "entrada"): Promise<void> => {
      if (isMobile(page)) await showTab(page, tab);
    };
    const evo = page.locator('.evolucion-col[data-column="evolucion"] .evolucion-col-text');
    const evoText = async (): Promise<string> => evo.inputValue();
    const reprocess = async (): Promise<void> => {
      await openExtra("entrada");
      await processActive(page);
    };

    await openExtra("recorrida");
    await page.locator("#recorrida").fill("Ronda: agregar enoxaparina.");
    await expect(page.locator("#recorridaToggle")).toHaveText("Incluir en EVO ✓");
    await expect(page.locator("#recorridaToggle")).toHaveAttribute("aria-pressed", "true");
    await openExtra("pendientes");
    await page.locator("#pendingInput").fill("Solicitar ecografía abdominal");
    await page.locator("#pendingAdd").click();
    await page.locator("#pendingInput").fill("Pendiente sin hacer XYZ");
    await page.locator("#pendingInput").press("Enter");
    await page.locator("#pendingList .evolucion-pending-check").first().click();
    await expect(page.locator("#pendientesToggle")).toHaveText("Incluir en EVO ✓");
    await expect(page.locator("#pendientesToggle")).toHaveAttribute("aria-pressed", "true");

    await reprocess();
    await expect.poll(evoText).toContain("RECORRIDA\nRonda: agregar enoxaparina.");
    await expect.poll(evoText).toContain("PENDIENTES REALIZADOS\n- Solicitar ecografía abdominal");
    expect(await evoText()).not.toContain("Pendiente sin hacer XYZ");
    await expect(page.locator("#staleBanner")).toBeHidden();

    // Hide the recorrida: local stale notice appears and nothing is sent until the user asks to update.
    await openExtra("recorrida");
    await page.locator("#recorridaToggle").click();
    await expect(page.locator("#recorridaToggle")).toHaveText("Oculto en EVO");
    await expect(page.locator("#recorridaToggle")).toHaveAttribute("aria-pressed", "false");
    // Still stale until the model is rerun (the EVO shows the previous rerun result).
    expect(await evoText()).toContain("RECORRIDA\nRonda: agregar enoxaparina.");
    await expect(page.locator("#staleBanner")).toBeVisible();
    await page.locator("#staleUpdateBtn").click();
    await expect(page.locator("#staleBanner")).toBeHidden();
    await expect.poll(evoText).not.toContain("RECORRIDA");
    await expect.poll(evoText).not.toContain("agregar enoxaparina");
    await expect.poll(evoText).toContain("PENDIENTES REALIZADOS\n- Solicitar ecografía abdominal");

    // Hide done pendientes, rerun: the EVO block disappears completely, but the tags remain local.
    await openExtra("pendientes");
    await page.locator("#pendientesToggle").click();
    await expect(page.locator("#pendientesToggle")).toHaveText("Oculto en EVO");
    await expect(page.locator("#staleBanner")).toBeVisible();
    await page.locator("#staleUpdateBtn").click();
    await expect.poll(evoText).not.toContain("PENDIENTES REALIZADOS");
    await expect.poll(evoText).not.toMatch(/Solicitar ecografía abdominal/);
    await expect(page.locator("#pendingList .evolucion-pending-tag")).toHaveCount(2);

    // Show both again and rerun: blocks come back once each.
    await openExtra("pendientes");
    await page.locator("#pendientesToggle").click();
    await openExtra("recorrida");
    await page.locator("#recorridaToggle").click();
    await expect(page.locator("#staleBanner")).toBeVisible();
    await page.locator("#staleUpdateBtn").click();
    await expect(page.locator("#staleBanner")).toBeHidden();
    await expect.poll(evoText).toContain("RECORRIDA\nRonda: agregar enoxaparina.");
    await expect.poll(evoText).toContain("PENDIENTES REALIZADOS\n- Solicitar ecografía abdominal");
    const restored = await evoText();
    expect((restored.match(/RECORRIDA/g) || []).length).toBe(1);
    expect((restored.match(/PENDIENTES REALIZADOS/g) || []).length).toBe(1);

    // Complete plain text follows the same flags after the rerun.
    await showTab(page, "todo");
    await expect(page.locator("#plainText")).toHaveValue(/RECORRIDA\nRONDA: AGREGAR ENOXAPARINA\./);
    await expect(page.locator("#plainText")).toHaveValue(/PENDIENTES REALIZADOS\n- SOLICITAR ECOGRAFÍA ABDOMINAL/);
    await expect(page.locator("#plainText")).not.toHaveValue(/PENDIENTE SIN HACER XYZ/);

    // Handoff Planes: concise actions only (no diagnosis/treatment repetition), plus done pendientes.
    await openHandoff(page);
    const planesCell = page.locator(".hm-row").first().locator(".hm-cell").nth(4);
    await expect(planesCell).toHaveValue(/ANTIAGREGACIÓN DUAL/);
    await expect(planesCell).toHaveValue(/CEFALOSPORINA \+ MACRÓLIDO/);
    await expect(planesCell).toHaveValue(/PASA A SALA/);
    await expect(planesCell).not.toHaveValue(/TAC CONTROL 16\/12 CON MEJORÍA/);
    await expect(planesCell).toHaveValue(/PENDIENTES REALIZADOS\n- SOLICITAR ECOGRAFÍA ABDOMINAL/);
    await expect(planesCell).not.toHaveValue(/PENDIENTE SIN HACER XYZ/);
    await expect(planesCell).not.toHaveValue(/RONDA: AGREGAR ENOXAPARINA/);
    await expect(planesCell).not.toHaveValue(/INFARTO AGUDO/);
    // The toggle also hides done pendientes from the handoff Planes.
    await page.locator("#handoffMockBack").click();
    await openExtra("pendientes");
    await page.locator("#pendientesToggle").click();
    await openHandoff(page);
    const hiddenPlanes = page.locator(".hm-row").first().locator(".hm-cell").nth(4);
    await expect(hiddenPlanes).not.toHaveValue(/PENDIENTES REALIZADOS/);
    await expect(hiddenPlanes).not.toHaveValue(/SOLICITAR ECOGRAFÍA/);
    await expect(hiddenPlanes).toHaveValue(/ANTIAGREGACIÓN DUAL/);
    await expect(hiddenPlanes).toHaveValue(/PASA A SALA/);
    await expect(hiddenPlanes).not.toHaveValue(/INFARTO AGUDO/);
  });

  test("Recorrida y Pendientes: notas y tags por cama con hecho/no hecho", async ({ page }) => {
    const openExtra = async (tab: "recorrida" | "pendientes"): Promise<void> => {
      if (isMobile(page)) await showTab(page, tab);
    };
    const openBed = async (index: number): Promise<void> => {
      await page.locator(`.evolucion-bed[data-bed-idx="${index}"]`).click();
    };

    // Recorrida: free text per bed.
    await openExtra("recorrida");
    await expect(page.locator(".evolucion-recorrida-pane")).toBeVisible();
    if (isMobile(page)) {
      await expect(page.locator("#inputWrap")).toBeHidden();
      await expect(page.locator("#output .evolucion-results")).toBeHidden();
    }
    await page.locator("#recorrida").fill("Agregar enoxaparina. Solicitar ecografía abdominal. Interconsulta cardiología.");
    await expect(page.locator("#recorrida")).toHaveValue(/Agregar enoxaparina/);

    // Pendientes: add with button and Enter, tags with checkbox.
    await openExtra("pendientes");
    await expect(page.locator(".evolucion-pendientes-pane")).toBeVisible();
    await expect(page.locator("#pendingEmpty")).toBeVisible();
    await expect(page.locator("#pendingList .evolucion-pending-tag")).toHaveCount(0);
    await page.locator("#pendingInput").fill("Solicitar ecografía abdominal");
    await page.locator("#pendingAdd").click();
    await page.locator("#pendingInput").fill("Interconsulta cardiología");
    await page.locator("#pendingInput").press("Enter");
    await expect(page.locator("#pendingInput")).toHaveValue("");
    const tags = page.locator("#pendingList .evolucion-pending-tag");
    await expect(tags).toHaveCount(2);
    await expect(tags.nth(0)).toContainText("Solicitar ecografía abdominal");
    await expect(tags.nth(1)).toContainText("Interconsulta cardiología");
    await expect(page.locator("#pendingCount")).toHaveText("0 de 2 hechos");
    await expect(page.locator("#pendingEmpty")).toBeHidden();
    const check0 = tags.nth(0).locator(".evolucion-pending-check");
    await expect(check0).toHaveAttribute("role", "checkbox");
    await expect(check0).toHaveAttribute("aria-checked", "false");
    await check0.click();
    await expect(tags.nth(0)).toHaveClass(/is-done/);
    await expect(check0).toHaveAttribute("aria-checked", "true");
    await expect(page.locator("#pendingCount")).toHaveText("1 de 2 hechos");
    await tags.nth(0).locator(".evolucion-pending-check").click();
    await expect(tags.nth(0)).not.toHaveClass(/is-done/);
    await expect(page.locator("#pendingCount")).toHaveText("0 de 2 hechos");
    await tags.nth(0).locator(".evolucion-pending-check").click();
    await tags.nth(1).locator(".evolucion-pending-remove").click();
    await expect(tags).toHaveCount(1);
    await expect(tags.nth(0)).toHaveClass(/is-done/);
    await expect(page.locator("#pendingCount")).toHaveText("1 de 1 hechos");

    // Switching beds keeps each bed's own data.
    await openBed(1);
    await expect(page.locator("#pendingList .evolucion-pending-tag")).toHaveCount(0);
    await expect(page.locator("#pendingEmpty")).toBeVisible();
    await openExtra("recorrida");
    await expect(page.locator("#recorrida")).toHaveValue("");
    await page.locator("#recorrida").fill("C2: controlar laboratorio y diuresis.");
    await openExtra("pendientes");
    await page.locator("#pendingInput").fill("Controlar laboratorio");
    await page.locator("#pendingAdd").click();
    await expect(tags).toHaveCount(1);
    await expect(tags.nth(0)).toContainText("Controlar laboratorio");
    await expect(tags.nth(0)).not.toHaveClass(/is-done/);

    await openBed(0);
    await openExtra("pendientes");
    await expect(tags).toHaveCount(1);
    await expect(tags.nth(0)).toContainText("Solicitar ecografía abdominal");
    await expect(tags.nth(0)).toHaveClass(/is-done/);
    await openExtra("recorrida");
    await expect(page.locator("#recorrida")).toHaveValue(/Agregar enoxaparina/);
  });

  test("móvil: el scroll colapsa toda la cabecera aunque un campo tenga foco y vuelve al subir", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a móvil");
    await page.locator("#input").focus();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(320);
    await expect(page.locator("#shell")).toHaveClass(/is-topbar-collapsed/);
    const chrome = (await page.locator(".evolucion-chrome").boundingBox())!;
    expect(chrome.y + chrome.height).toBeLessThanOrEqual(0);
    const toolbar = (await page.locator(".evolucion-toolbar").boundingBox())!;
    expect(toolbar.y + toolbar.height).toBeLessThanOrEqual(0);
    await page.evaluate(() => window.scrollBy(0, -60));
    await page.waitForTimeout(320);
    await expect(page.locator("#shell")).not.toHaveClass(/is-topbar-collapsed/);
    const restored = (await page.locator(".evolucion-chrome").boundingBox())!;
    expect(restored.y).toBeGreaterThanOrEqual(-1);
    expect(restored.height).toBeGreaterThan(40);
  });

  test("móvil: editando el texto plano, el scroll oculta la cabecera y al subir reaparece", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a móvil");
    await showTab(page, "todo");
    const plain = page.locator("#plainText");
    await expect(plain).toBeVisible();
    await plain.focus();
    await expect(page.locator("#shell")).not.toHaveClass(/is-topbar-collapsed/);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(320);
    await expect(page.locator("#shell")).toHaveClass(/is-topbar-collapsed/);
    await expect(page.locator(".evolucion-chrome")).toHaveCSS("opacity", "0");
    const hidden = (await page.locator(".evolucion-chrome").boundingBox())!;
    expect(hidden.y + hidden.height).toBeLessThanOrEqual(0);
    await page.evaluate(() => window.scrollBy(0, -80));
    await page.waitForTimeout(320);
    await expect(page.locator("#shell")).not.toHaveClass(/is-topbar-collapsed/);
  });

  test("Entrega de guardia: escribir en una celda mantiene la cabecera visible", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a móvil");
    await openHandoff(page);
    const cell = page.locator(".hm-cell").first();
    await cell.focus();
    await page.evaluate(() => {
      (document.querySelector(".handoff-mock-scroll") as HTMLElement).scrollTop = 160;
    });
    await page.waitForTimeout(220);
    await expect(page.locator("#handoffMock")).not.toHaveClass(/is-collapsed/);
    await expect(page.locator(".handoff-mock-head")).toBeVisible();
    await cell.evaluate((el) => (el as HTMLTextAreaElement).blur());
    await page.evaluate(() => {
      (document.querySelector(".handoff-mock-scroll") as HTMLElement).scrollTop = 0;
    });
    await page.waitForTimeout(60);
    await page.evaluate(() => {
      (document.querySelector(".handoff-mock-scroll") as HTMLElement).scrollTop = 160;
    });
    await page.waitForTimeout(220);
    await expect(page.locator("#handoffMock")).toHaveClass(/is-collapsed/);
  });

  test("móvil: respeta prefers-reduced-motion y mantiene foco visible", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a móvil");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const duration = await page
      .locator(".evolucion-topbar")
      .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
    expect(duration).toBeLessThan(0.01);
    await page.keyboard.press("Tab");
    if ((await page.evaluate(() => document.activeElement?.tagName)) === "BODY") {
      await page.keyboard.press("Tab");
    }
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { style: cs.outlineStyle, width: cs.outlineWidth };
    });
    expect(outline).not.toBeNull();
    expect(outline!.style).toBe("solid");
    expect(outline!.width).toBe("2px");
  });

  test("móvil: estado vacío guiado antes de procesar", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a móvil");
    await page.locator(".evolucion-bed-add").click();
    await page.locator("#input").fill("16/12: nota nueva de la cama vacía para procesar.");
    await page.locator('.evolucion-nav-btn[data-nav="evolucion"]').click();
    await expect(page.locator("#emptyState")).toBeVisible();
    await expect(page.locator(".evolucion-results")).toBeHidden();
    await expect(page.locator("#handoffBtn")).toBeVisible();
    await page.locator("#emptyData").click();
    await expect(page.locator("#input")).toBeVisible();
    await expect(page.locator("#emptyState")).toBeHidden();
    await page.locator('.evolucion-nav-btn[data-nav="evolucion"]').click();
    await page.locator("#emptyProcess").click();
    await expect(page.locator("#toast")).toContainText("Evolución lista.", { timeout: 8_000 });
    await expect(page.locator("#emptyState")).toBeHidden();
    await expect(page.locator(`${EVO_COL} textarea`)).toBeVisible();
  });

  test("Pixel 9: vistas principales sin controles chicos ni superposiciones", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a Pixel 9 / móvil");
    const viewport = page.viewportSize()!;
    const audit = async (tag: string): Promise<void> => {
      const small = await page.evaluate(() => {
        const out: Array<{ sel: string; w: number; h: number; text: string }> = [];
        const els = Array.from(
          document.querySelectorAll<HTMLElement>(
            ".evolucion-shell button, .evolucion-shell input, .evolucion-shell select, .evolucion-shell textarea",
          ),
        );
        for (const el of els) {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (r.width <= 0 || r.height <= 0 || cs.visibility === "hidden" || cs.display === "none") continue;
          if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
          if (r.height < 36 || r.width < 36) {
            out.push({
              sel: el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + String(el.className).trim().split(" ").join("."),
              w: Math.round(r.width),
              h: Math.round(r.height),
              text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 28),
            });
          }
        }
        return out;
      });
      expect(small, "controles táctiles chicos en " + tag).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      expect(overflow, "sin scroll horizontal de página en " + tag).toBe(true);
    };
    const hit = async (selector: string): Promise<void> => {
      const locator = page.locator(selector).first();
      const check = async (): Promise<boolean> => {
        const box = await locator.boundingBox();
        if (!box) return false;
        return page.evaluate(
          ([x, y, sel]) => {
            const el = document.elementFromPoint(x, y);
            const target = document.querySelector(sel);
            return Boolean(el && target && (el === target || target.contains(el)));
          },
          [box.x + box.width / 2, box.y + box.height / 2, selector] as const,
        );
      };
      if (!(await check())) {
        await locator.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await expect
          .poll(check, { timeout: 2500, message: selector + " debe ser clicable sin superposición" })
          .toBe(true);
      } else {
        expect(true).toBe(true);
      }
    };

    // Datos (cargar)
    await audit("Datos");
    await hit("#menuBtn");
    for (const nav of ["entrada", "recorrida", "pendientes", "diagnostico", "evolucion", "plan", "todo"]) {
      await hit('.evolucion-nav-btn[data-nav="' + nav + '"]');
    }
    await showTab(page, "recorrida");
    await expect(page.locator("#recorrida")).toBeVisible();
    await hit("#recorrida");
    await audit("Recorrida");
    await showTab(page, "pendientes");
    await expect(page.locator("#pendingInput")).toBeVisible();
    await page.locator("#pendingInput").fill("Solicitar ecografía abdominal");
    await page.locator("#pendingAdd").click();
    await expect(page.locator("#pendingList .evolucion-pending-tag")).toHaveCount(1);
    await hit("#pendingInput");
    await hit("#pendingAdd");
    await audit("Pendientes");
    await showTab(page, "entrada");
    await expect(page.locator("#input")).toBeVisible();
    await expect(page.locator("#barAttach")).toHaveCount(0);
    for (const id of ["#processBtn", "#handoffBtn"]) await hit(id);
    await expect(page.locator("#barWa")).toHaveCount(0);
    await expect(page.locator("#barMail")).toHaveCount(0);
    for (const sel of [".evolucion-bed", ".evolucion-icon-btn", ".evolucion-nav-btn", "#processBtn", "#handoffBtn"]) {
      const h = (await page.locator(sel).first().boundingBox())!.height;
      expect(h, sel + " objetivo táctil de 44 px").toBeGreaterThanOrEqual(43.5);
    }
    const topbar = (await page.locator(".evolucion-topbar").boundingBox())!;
    const navBox = (await page.locator(".evolucion-nav").boundingBox())!;
    expect(navBox.y).toBeGreaterThanOrEqual(topbar.y + 40);
    expect(topbar.height).toBeLessThan(130);

    // Menú enfocado: items táctiles y dentro del viewport.
    await openMenu(page);
    for (const text of ["Procesar pendientes", "Renombrar cama", "Primeros pasos", "Modo avanzado"]) {
      await expect(page.locator(".mock-menu-item", { hasText: text }).first()).toBeVisible();
    }
    const focusItems = page.locator(".mock-menu-item");
    const focusCount = await focusItems.count();
    expect(focusCount).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < focusCount; i++) {
      const box = (await focusItems.nth(i).boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(40);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
    }
    const focusMenuBox = (await page.locator("#mockMenu").boundingBox())!;
    expect(focusMenuBox.y + focusMenuBox.height).toBeLessThanOrEqual(viewport.height + 1);
    await page.keyboard.press("Escape");
    await expect(page.locator("#mockMenu")).toBeHidden();

    // Resultado EVO y Enviar.
    await processActive(page);
    await audit("EVO");
    await showTab(page, "todo");
    await audit("Enviar");
    await expect(page.locator("#expandPlain")).toHaveCount(0);

    // Avanzado + menú completo + límites.
    await enableAdvanced(page);
    await openMenu(page);
    const advItems = page.locator(".mock-menu-item");
    const advCount = await advItems.count();
    for (let i = 0; i < advCount; i++) {
      const box = (await advItems.nth(i).boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(40);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
    }
    const menuBox = (await page.locator("#mockMenu").boundingBox())!;
    expect(menuBox.y).toBeGreaterThanOrEqual(0);
    expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(viewport.height + 1);
    await page.keyboard.press("Escape");
    await page.locator("#limitsBtn").click();
    await expect(page.locator("#limitsPanel")).toHaveClass(/is-open/);
    await audit("Límites");
    await hit("#limitsReset");
  });

  test("móvil: el bloque superior se colapsa al scrollear hacia abajo y vuelve al subir", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a móvil");
    const scrollable = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(scrollable).toBeGreaterThan(40);
    const initial = (await page.locator(".evolucion-topbar").boundingBox())!;
    expect(initial.y).toBeLessThan(80);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(260);
    await expect(page.locator("#shell")).toHaveClass(/is-topbar-collapsed/);
    const collapsed = (await page.locator(".evolucion-topbar").boundingBox())!;
    expect(collapsed.y + collapsed.height).toBeLessThanOrEqual(0);
    await expect(page.locator("#mobileBar")).toHaveCount(0);
    await page.evaluate(() => window.scrollBy(0, -40));
    await page.waitForTimeout(260);
    await expect(page.locator("#shell")).not.toHaveClass(/is-topbar-collapsed/);
    const restored = (await page.locator(".evolucion-topbar").boundingBox())!;
    expect(restored.y).toBeGreaterThanOrEqual(-1);
    expect(restored.height).toBeGreaterThan(40);
  });

  test("Entrega de guardia: cabecera y acciones se colapsan al scrollear la tabla y vuelven al subir", async ({ page }) => {
    if (!isMobile(page)) {
      // Make the 3-row demo table scrollable on desktop as well.
      await page.setViewportSize({ width: 1440, height: 400 });
    }
    await openHandoff(page);
    const before = await page.evaluate(() => {
      const sc = document.querySelector(".handoff-mock-scroll") as HTMLElement;
      return { height: sc.clientHeight, scrollHeight: sc.scrollHeight };
    });
    expect(before.scrollHeight).toBeGreaterThan(before.height + 15);
    await page.evaluate(() => {
      (document.querySelector(".handoff-mock-scroll") as HTMLElement).scrollTop = 140;
    });
    await page.waitForTimeout(180);
    await expect(page.locator("#handoffMock")).toHaveClass(/is-collapsed/);
    await expect(page.locator(".handoff-mock-head")).toBeHidden();
    await expect(page.locator(".handoff-mock-actions")).toBeHidden();
    const after = await page.evaluate(
      () => (document.querySelector(".handoff-mock-scroll") as HTMLElement).clientHeight,
    );
    expect(after).toBeGreaterThan(before.height + 40);
    await expect(page.locator(".hm-row").first()).toBeVisible();
    await expect(page.locator("#handoffMockRestore")).toBeVisible();
    await page.locator("#handoffMockRestore").click();
    await page.waitForTimeout(180);
    await expect(page.locator("#handoffMock")).not.toHaveClass(/is-collapsed/);
    await expect(page.locator("#handoffMockRestore")).toBeHidden();
    await expect(page.locator(".handoff-mock-head")).toBeVisible();
    await expect(page.locator(".handoff-mock-actions")).toBeVisible();
    const restored = await page.evaluate(
      () => (document.querySelector(".handoff-mock-scroll") as HTMLElement).clientHeight,
    );
    expect(Math.abs(restored - before.height)).toBeLessThanOrEqual(2);
    await expectColumnsAligned(page);
  });

  test("Pixel 9: Entrega de guardia táctil, sin superposiciones y tabla usable (vertical y girada)", async ({ page }) => {
    test.skip(!isMobile(page), "solo aplica a Pixel 9 / móvil");
    const viewport = page.viewportSize()!;
    await openHandoff(page);

    const auditHandoff = async (tag: string): Promise<void> => {
      const data = await page.evaluate(() => {
        const root = document.querySelector(".handoff-mock")!;
        const clippedRect = (el: Element) => {
          const r = el.getBoundingClientRect();
          let left = r.left;
          let top = r.top;
          let right = r.right;
          let bottom = r.bottom;
          let p = el.parentElement;
          while (p && p !== root) {
            const cs = getComputedStyle(p);
            if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
              const pr = p.getBoundingClientRect();
              left = Math.max(left, pr.left);
              top = Math.max(top, pr.top);
              right = Math.min(right, pr.right);
              bottom = Math.min(bottom, pr.bottom);
            }
            p = p.parentElement;
          }
          left = Math.max(left, 0);
          top = Math.max(top, 0);
          right = Math.min(right, innerWidth);
          bottom = Math.min(bottom, innerHeight);
          return { left, top, right, bottom, width: right - left, height: bottom - top };
        };
        const els = Array.from(
          root.querySelectorAll<HTMLElement>("button, input, select, textarea"),
        ).filter((el) => {
          const r = clippedRect(el);
          const cs = getComputedStyle(el);
          return (
            r.width > 1 &&
            r.height > 1 &&
            cs.display !== "none" &&
            cs.visibility !== "hidden"
          );
        });
        const small: Array<{ id: string; w: number; h: number }> = [];
        for (const el of els) {
          if (el.classList.contains("hm-open")) continue;
          const r = el.getBoundingClientRect();
          const minSide = Math.min(r.width, r.height);
          if (minSide < 35.5) {
            small.push({
              id: el.id || el.tagName.toLowerCase() + "." + String(el.className).trim().split(/\s+/).join("."),
              w: Math.round(r.width),
              h: Math.round(r.height),
            });
          }
        }
        const overlaps: Array<{ a: string; b: string; ox: number; oy: number }> = [];
        for (let i = 0; i < els.length; i++) {
          for (let j = i + 1; j < els.length; j++) {
            const a = els[i];
            const b = els[j];
            if (a.contains(b) || b.contains(a)) continue;
            const ra = clippedRect(a);
            const rb = clippedRect(b);
            const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
            const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
            if (ox > 2 && oy > 2) {
              overlaps.push({
                a: a.id || a.tagName.toLowerCase() + "." + String(a.className).trim().split(/\s+/)[0],
                b: b.id || b.tagName.toLowerCase() + "." + String(b.className).trim().split(/\s+/)[0],
                ox: Math.round(ox),
                oy: Math.round(oy),
              });
            }
          }
        }
        return { small, overlaps };
      });
      expect(data.small, "controles chicos en Entrega (" + tag + ")").toEqual([]);
      expect(data.overlaps, "superposiciones en Entrega (" + tag + ")").toEqual([]);
    };

    // Cabecera: estado arriba y una sola barra de acciones debajo.
    const head = await page.evaluate(() => {
      const sub = document.querySelector(".handoff-mock-subrow")!.getBoundingClientRect();
      const row = document.querySelector(".handoff-mock-actions")!.getBoundingClientRect();
      const scroll = document.querySelector(".handoff-mock-scroll")!.getBoundingClientRect();
      return {
        subBottom: sub.bottom,
        rowTop: row.top,
        rowRight: row.right,
        scrollTop: scroll.top,
      };
    });
    expect(head.subBottom).toBeLessThanOrEqual(head.rowTop + 1);
    expect(head.rowTop + 40).toBeLessThanOrEqual(head.scrollTop + 1);
    expect(head.rowRight).toBeLessThanOrEqual(viewport.width + 1);
    await auditHandoff("vertical");

    for (const id of ["#handoffMockBack", "#handoffMockGen", "#handoffMockWord", "#handoffMockFontDown", "#handoffMockFontUp", "#handoffMockWa", "#handoffMockMore"]) {
      const box = (await page.locator(id).boundingBox())!;
      expect(box.height, id + " táctil").toBeGreaterThanOrEqual(40);
      const ok = await page.evaluate(
        ([x, y, sel]) => {
          const el = document.elementFromPoint(x, y);
          const target = document.querySelector(sel);
          return Boolean(el && target && (el === target || target.contains(el)));
        },
        [box.x + box.width / 2, box.y + box.height / 2, id] as const,
      );
      expect(ok, id + " clicable").toBe(true);
    }
    const openBox = (await page.locator(".hm-open").first().boundingBox())!;
    expect(openBox.height).toBeGreaterThanOrEqual(30);
    expect(openBox.width).toBeGreaterThanOrEqual(38);
    const nameBox = (await page.locator(".hm-name-input").first().boundingBox())!;
    expect(nameBox.height).toBeGreaterThanOrEqual(43.5);
    expect(parseFloat(await page.locator(".hm-name-input").first().evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
    const thStyle = await page.locator(".hm-th").nth(1).evaluate((el) => {
      const cs = getComputedStyle(el);
      return { size: parseFloat(cs.fontSize), transform: cs.textTransform };
    });
    expect(thStyle.size).toBeGreaterThanOrEqual(11);
    expect(thStyle.transform).toBe("uppercase");

    // La tabla scrollea horizontalmente con Cama fija y la última columna accesible.
    const scrollInfo = await page.evaluate(() => {
      const sc = document.querySelector(".handoff-mock-scroll") as HTMLElement;
      sc.scrollLeft = sc.scrollWidth;
      return { scrollLeft: sc.scrollLeft, scrollWidth: sc.scrollWidth, clientWidth: sc.clientWidth };
    });
    expect(scrollInfo.scrollWidth).toBeGreaterThan(scrollInfo.clientWidth + 50);
    expect(scrollInfo.scrollLeft).toBeGreaterThan(50);
    await page.waitForTimeout(80);
    const sticky = await page.evaluate(() => {
      const sc = document.querySelector(".handoff-mock-scroll")!.getBoundingClientRect();
      const bed = document.querySelector(".hm-row .hm-bed")!.getBoundingClientRect();
      const headBed = document.querySelector(".hm-head th")!.getBoundingClientRect();
      const last = document.querySelector('.hm-row .hm-field[data-field="planes"]')!.getBoundingClientRect();
      return { scLeft: sc.left, scRight: sc.right, bedLeft: bed.left, headLeft: headBed.left, lastRight: last.right };
    });
    expect(Math.abs(sticky.bedLeft - sticky.scLeft)).toBeLessThanOrEqual(2);
    expect(Math.abs(sticky.headLeft - sticky.scLeft)).toBeLessThanOrEqual(2);
    expect(sticky.lastRight).toBeLessThanOrEqual(sticky.scRight + 1);

    // Cabecera de tabla sticky al scrollear verticalmente.
    const stickyTop = await page.evaluate(() => {
      const sc = document.querySelector(".handoff-mock-scroll") as HTMLElement;
      sc.scrollLeft = 0;
      sc.scrollTop = sc.scrollHeight;
      const scRect = sc.getBoundingClientRect();
      const th = document.querySelector(".hm-head th")!.getBoundingClientRect();
      return { scTop: scRect.top, thTop: th.top, scrollTop: sc.scrollTop };
    });
    expect(stickyTop.scrollTop).toBeGreaterThan(20);
    expect(Math.abs(stickyTop.thTop - stickyTop.scTop)).toBeLessThanOrEqual(2);
    // Al subir, la cabecera y acciones vuelven antes de abrir el menú.
    await page.evaluate(() => {
      const sc = document.querySelector(".handoff-mock-scroll") as HTMLElement;
      sc.scrollLeft = 0;
      sc.scrollTop = 0;
    });
    await page.waitForTimeout(120);
    if (await page.locator("#handoffMockRestore").isVisible()) {
      await page.locator("#handoffMockRestore").click();
    }
    await expect(page.locator("#handoffMock")).not.toHaveClass(/is-collapsed/);
    await expect(page.locator("#handoffMockMore")).toBeVisible();

    // Menú ⋯ táctil y dentro de pantalla.
    await page.locator("#handoffMockMore").click();
    await expect(page.locator("#handoffMockMoreMenu")).toBeVisible();
    const menu = await page.evaluate(() => {
      const box = document.querySelector("#handoffMockMoreMenu")!.getBoundingClientRect();
      const items = Array.from(document.querySelectorAll("#handoffMockMoreMenu .handoff-mock-btn, #handoffMockMoreMenu select")).map((el) => {
        const r = el.getBoundingClientRect();
        return { h: r.height, w: r.width };
      });
      return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, items };
    });
    expect(menu.left).toBeGreaterThanOrEqual(0);
    expect(menu.right).toBeLessThanOrEqual(viewport.width + 1);
    expect(menu.top).toBeGreaterThanOrEqual(0);
    expect(menu.bottom).toBeLessThanOrEqual(viewport.height + 1);
    for (const item of menu.items) {
      expect(item.h).toBeGreaterThanOrEqual(42);
      expect(item.w).toBeGreaterThanOrEqual(40);
    }
    await page.locator(".handoff-mock-date").click();
    await expect(page.locator("#handoffMockMoreMenu")).toBeHidden();

    // Girada (Ampliar): ocupa la pantalla, controles táctiles y sin superposiciones.
    await page.evaluate(() => {
      const sc = document.querySelector(".handoff-mock-scroll") as HTMLElement;
      sc.scrollLeft = 0;
      sc.scrollTop = 0;
    });
    await openHandoffMore(page);
    await page.locator("#handoffMockFull").click();
    await expect(page.locator("#handoffMock")).toHaveClass(/is-rotated/);
    await page.waitForTimeout(350);
    const card = (await page.locator(".handoff-mock-card").boundingBox())!;
    expect(Math.abs(card.width - viewport.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(card.height - viewport.height)).toBeLessThanOrEqual(1);
    await auditHandoff("girada");
    for (const sel of ["#handoffMockBack", "#handoffMockGen", "#handoffMockWord", "#handoffMockFontDown", "#handoffMockFontUp", "#handoffMockWa", "#handoffMockMore"]) {
      const box = (await page.locator(sel).boundingBox())!;
      expect(Math.min(box.width, box.height), sel + " táctil girada").toBeGreaterThanOrEqual(39.5);
    }
    const rotatedTh = await page.locator(".hm-th").nth(1).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(rotatedTh).toBeGreaterThanOrEqual(10);
    await openHandoffMore(page);
    await page.locator("#handoffMockFull").click();
    await expect(page.locator("#handoffMock")).not.toHaveClass(/is-rotated/);
    await expectColumnsAligned(page);
  });
});
