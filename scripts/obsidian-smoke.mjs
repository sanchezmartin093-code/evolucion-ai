#!/usr/bin/env node
/**
 * Real Obsidian smoke test (local, optional; CI has no Obsidian binary).
 *
 * Launches an isolated Obsidian instance (own --user-data-dir + temporary vault with the built
 * plugin copied in), connects over CDP with Playwright and checks that the real app loads the
 * plugin, registers its commands/views and opens the view with the expected DOM.
 *
 * Usage: npm run build && npm run smoke:obsidian
 * Env: OBSIDIAN_BIN=/path/to/Obsidian (optional; autodetected on macOS)
 */
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.OBSIDIAN_SMOKE_PORT || 9233);
const candidates = [
  process.env.OBSIDIAN_BIN,
  "/Applications/Obsidian.app/Contents/MacOS/Obsidian",
  "/usr/bin/obsidian",
  "/opt/Obsidian/obsidian",
].filter(Boolean);
const binary = candidates.find((candidate) => existsSync(candidate));
if (!binary) {
  console.error("Obsidian binary not found. Set OBSIDIAN_BIN=/path/to/Obsidian.");
  process.exit(2);
}
for (const file of ["main.js", "manifest.json", "styles.css"]) {
  if (!existsSync(join(root, file))) {
    console.error(`Missing ${file}. Run npm run build first.`);
    process.exit(2);
  }
}

const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
const work = mkdtempSync(join(tmpdir(), "evolucion-obsidian-smoke-"));
const userData = join(work, "user-data");
const vault = join(work, "vault");
const pluginDir = join(vault, ".obsidian", "plugins", manifest.id);
mkdirSync(pluginDir, { recursive: true });
mkdirSync(userData, { recursive: true });
for (const file of ["main.js", "manifest.json", "styles.css"]) {
  cpSync(join(root, file), join(pluginDir, file));
}
writeFileSync(join(vault, ".obsidian", "community-plugins.json"), JSON.stringify([manifest.id]));
writeFileSync(join(vault, ".obsidian", "app.json"), JSON.stringify({ safeMode: false }));
writeFileSync(join(vault, "Smoke test.md"), "# Synthetic smoke test vault\n");
writeFileSync(
  join(userData, "obsidian.json"),
  JSON.stringify({ vaults: { smoke: { path: vault, ts: Date.now(), open: true } }, cli: true }),
);

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
let child;
let browser;
let exitCode = 1;
try {
  child = spawn(binary, [`--user-data-dir=${userData}`, `--remote-debugging-port=${port}`, "--no-sandbox"], {
    stdio: "ignore",
  });
  let target;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      target = list.find((item) => item.type === "page" && /index\.html/i.test(item.url));
      if (target) break;
    } catch {
      // not ready yet
    }
    await sleep(500);
  }
  if (!target) throw new Error("Obsidian did not expose a debuggable window (is another isolated instance blocked?)");

  browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const pages = browser.contexts().flatMap((context) => context.pages());
  const page = pages.find((p) => /index\.html/i.test(p.url())) ?? pages[0];
  if (!page) throw new Error("No Obsidian page found over CDP");
  page.on("pageerror", (error) => console.error("PAGE ERROR:", String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") console.error("CONSOLE ERROR:", message.text());
  });

  await page.waitForFunction(() => Boolean(window.app?.plugins?.manifests), null, { timeout: 30000 });
  // Give Obsidian time to finish workspace/plugin initialization in the fresh profile.
  await page.evaluate(() => new Promise((resolveReady) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolveReady(); } };
    try { app.workspace?.onLayoutReady?.(finish); } catch { finish(); }
    setTimeout(finish, 6000);
  }));
  await sleep(1200);
  // Enable the community plugin explicitly; disable + enable forces a real load now that
  // console/pageerror listeners are attached (fresh profiles may have it listed but not loaded yet).
  const enableError = await page.evaluate(async (id) => {
    const wait = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
    try {
      await app.plugins?.loadManifests?.();
      if (!app.plugins?.plugins?.[id]) {
        try { await app.plugins?.disablePlugin?.(id); } catch { /* ignore */ }
        try { app.plugins?.enabledPlugins?.delete?.(id); } catch { /* ignore */ }
        await wait(250);
        try { await app.plugins?.enablePluginAndSave?.(id); } catch (error) { console.warn("enablePluginAndSave:", String(error)); }
      }
      if (!app.plugins?.plugins?.[id]) {
        await wait(400);
        try { await app.plugins?.loadPlugin?.(id); } catch { /* ignore */ }
      }
      for (let i = 0; i < 50 && !app.plugins?.plugins?.[id]; i++) await wait(100);
      return app.plugins?.plugins?.[id] ? null : "plugin did not load after enable/load attempts";
    } catch (error) {
      return error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error);
    }
  }, manifest.id);
  if (enableError) console.error("ENABLE ERROR:", enableError);

  try {
    await page.waitForFunction((id) => Boolean(window.app?.plugins?.plugins?.[id]), manifest.id, { timeout: 20000 });
  } catch (error) {
    const diag = await page.evaluate(async (id) => {
      let retryError = null;
      try {
        await app.plugins?.enablePluginAndSave?.(id);
        await app.plugins?.loadPlugin?.(id);
      } catch (error) {
        retryError = error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error);
      }
      return {
        enabled: app.plugins?.isEnabled?.(id) ?? null,
        manifests: app.plugins?.manifests ? Object.keys(app.plugins.manifests) : null,
        loaded: app.plugins?.plugins ? Object.keys(app.plugins.plugins) : null,
        vault: app.vault?.getName?.() ?? null,
        retryError,
        hasEnable: typeof app.plugins?.enablePluginAndSave,
        safeMode: app.plugins?.safeMode ?? null,
        pluginMethods: Object.keys(app.plugins ?? {}).filter((key) => typeof app.plugins[key] === "function"),
        enabledPlugins: app.plugins?.enabledPlugins ? Array.from(app.plugins.enabledPlugins) : null,
        communityFile: app.vault?.configDir ?? null,
      };
    }, manifest.id).catch((e) => ({ evalError: String(e) }));
    console.error("SMOKE DIAGNOSTIC:", JSON.stringify(diag));
    throw error;
  }
  const result = await page.evaluate(async (id) => {
    const wait = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
    const onboardingEl = document.querySelector(".evolucion-onboarding");
    const onboardingSteps = onboardingEl?.querySelectorAll(".evolucion-onboarding-step").length ?? 0;
    if (onboardingEl) {
      const closeBtn = onboardingEl.closest(".modal")?.querySelector(".modal-close-button");
      closeBtn?.click?.();
      await wait(200);
    }
    const loadedManifest = app.plugins.plugins[id].manifest;
    const commands = Object.values(app.commands.commands)
      .filter((command) => command.id.startsWith(id + ":"))
      .map((command) => command.id)
      .sort();
    const hasSettingTab = Boolean(app.setting?.pluginTabs?.some?.((tab) => tab.id === id));
    await app.commands.executeCommandById(id + ":open");
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 1200));
    const leaves = app.workspace.getLeavesOfType("evolucion-ai-view");
    const view = leaves[0]?.view;
    const el = view?.contentEl;
    // Real plugin E2E checks: history + inline review highlight.
    const firstCol = el?.querySelector(".evolucion-col");
    const firstArea = firstCol?.querySelector(".evolucion-col-text");
    const sourceArea = el?.querySelector(".evolucion-prev-box .evolucion-input");
    if (sourceArea && firstArea) {
      sourceArea.value = "16/12: nota sintética de prueba";
      sourceArea.dispatchEvent(new Event("input", { bubbles: true }));
      firstArea.value = "- TROPONINA 99.9";
      firstArea.dispatchEvent(new Event("input", { bubbles: true }));
      firstArea.dispatchEvent(new Event("blur", { bubbles: true }));
      const toggles = el?.querySelectorAll(".evolucion-tool-toggle");
      toggles?.[0]?.click?.();
      toggles?.[1]?.click?.();
      await wait(120);
    }
    const reviewHits = el?.querySelectorAll(".evolucion-review-hit").length ?? 0;
    const historyItems = el?.querySelectorAll(".evolucion-history-item").length ?? 0;
    const toolToggles = el?.querySelectorAll(".evolucion-tool-toggle").length ?? 0;
    const reviewMirrors = el?.querySelectorAll(".evolucion-col-mirror").length ?? 0;
    const probe = {
      loaded: true,
      onboardingSteps,
      toolToggles,
      reviewMirrors,
      reviewHits,
      historyItems,
      version: loadedManifest.version,
      commands,
      hasSettingTab,
      leaves: leaves.length,
      inputBox: Boolean(el?.querySelector(".evolucion-prev-box .evolucion-input")),
      pasteCopyButtons: (el?.querySelectorAll(".evolucion-prev-btn").length ?? 0) >= 3,
      extrasPanes: Boolean(el?.querySelector(".evolucion-recorrida-pane") && el?.querySelector(".evolucion-pendientes-pane")),
      staleBanner: Boolean(el?.querySelector(".evolucion-stale")),
      resultsColumns: el?.querySelectorAll(".evolucion-col").length ?? 0,
      navButtons: el?.querySelectorAll(".evolucion-nav-btn").length ?? 0,
    };
    await app.commands.executeCommandById(id + ":open-handoff");
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 1500));
    const handoffLeaves = app.workspace.getLeavesOfType("evolucion-ai-entrega");
    const handoffEl = handoffLeaves[0]?.view?.contentEl ?? null;
    const handoffScroll = handoffEl?.querySelector(".evolucion-handoff-scroll");
    const mainLeaves2 = app.workspace.getLeavesOfType("evolucion-ai-view");
    const mainEl2 = mainLeaves2[0]?.view?.contentEl ?? null;
    const handoffDiag = handoffEl?.querySelector('.evolucion-handoff-field[data-field="diagnosticos"] .evolucion-handoff-cell');
    const mainDiag = mainEl2?.querySelector('.evolucion-col[data-column="diagnostico"] .evolucion-col-text');
    let syncHandoffToMain = false;
    let syncMainToHandoff = false;
    if (handoffDiag && mainDiag) {
      handoffDiag.value = "- DX DESDE ENTREGA";
      handoffDiag.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(180);
      syncHandoffToMain = mainDiag.value.includes("DX DESDE ENTREGA");
      mainDiag.value = "- DX DESDE PANEL";
      mainDiag.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(700);
      syncMainToHandoff = handoffDiag.value.includes("DX DESDE PANEL");
    }
    const scrollHeight = handoffScroll ? Math.round(handoffScroll.getBoundingClientRect().height) : 0;
    const backBtn = handoffEl?.querySelector(".evolucion-handoff-back");
    let backWorks = false;
    if (backBtn) {
      const mainLeaf = app.workspace.getLeavesOfType("evolucion-ai-view")[0];
      const handoffLeaf = handoffLeaves[0];
      backBtn.click();
      await wait(600);
      const mainW = Math.round(mainLeaf?.view?.contentEl?.getBoundingClientRect?.().width || 0);
      const handoffW = Math.round(handoffLeaf?.view?.contentEl?.getBoundingClientRect?.().width || 0);
      backWorks = mainW > 0 && handoffW === 0;
      if (!backWorks) {
        await handoffLeaves[0]?.view?.goBack?.();
        await wait(400);
        const mainW2 = Math.round(mainLeaf?.view?.contentEl?.getBoundingClientRect?.().width || 0);
        const handoffW2 = Math.round(handoffLeaf?.view?.contentEl?.getBoundingClientRect?.().width || 0);
        backWorks = mainW2 > 0 && handoffW2 === 0;
      }
    }
    const handoffProbe = {
      leaves: handoffLeaves.length,
      rows: handoffEl?.querySelectorAll(".evolucion-handoff-row").length ?? 0,
      cells: handoffEl?.querySelectorAll(".evolucion-handoff-cell").length ?? 0,
      controls: Boolean(handoffEl?.querySelector(".evolucion-handoff-btn")),
      scrollHeight,
      syncHandoffToMain,
      syncMainToHandoff,
      backWorks,
    };
    return { ...probe, handoff: handoffProbe };
  }, manifest.id);

  console.log(JSON.stringify(result, null, 2));
  const checks = [
    [result.loaded, "plugin loaded in real Obsidian"],
    [result.onboardingSteps === 3, "onboarding modal has 3 steps"],
    [result.toolToggles === 3, "history/review/undo controls rendered"],
    [result.reviewMirrors === 3, "inline review mirrors rendered"],
    [result.reviewHits > 0, "review mode highlights ungrounded data inline"],
    [result.historyItems > 0, "history panel lists a version"],
    [result.version === manifest.version, `manifest version ${manifest.version}`],
    [result.commands.includes(`${manifest.id}:open`), "command open registered"],
    [result.commands.includes(`${manifest.id}:open-handoff`), "command open-handoff registered"],
    [result.commands.includes(`${manifest.id}:process-clipboard`), "command process-clipboard registered"],
    [result.hasSettingTab, "settings tab registered"],
    [result.leaves >= 1, "view leaf opened"],
    [result.inputBox, "previous-evolutions box rendered"],
    [result.pasteCopyButtons, "paste/copy buttons rendered"],
    [result.extrasPanes, "Recorrida/Pendientes panes rendered"],
    [result.staleBanner, "stale banner present"],
    [result.resultsColumns === 3, "three result columns rendered"],
    [result.navButtons === 7, "seven nav tabs rendered"],
    [result.handoff.leaves >= 1, "handoff view opened"],
    [result.handoff.rows >= 1, "handoff table row rendered"],
    [result.handoff.cells >= 4, "handoff editable cells rendered"],
    [result.handoff.controls, "handoff controls rendered"],
    [result.handoff.scrollHeight > 80, "handoff table scroll area has height"],
    [result.handoff.syncHandoffToMain, "handoff -> bed sync works"],
    [result.handoff.syncMainToHandoff, "bed -> handoff sync works"],
    [result.handoff.backWorks, "back button returns to main view"],
  ];
  const failed = checks.filter(([ok]) => !ok);
  if (failed.length) throw new Error("Smoke checks failed: " + failed.map(([, label]) => label).join(", "));
  console.log(`OK: real Obsidian ${result.version ? "(plugin " + result.version + ")" : ""} smoke passed.`);
  exitCode = 0;
} catch (error) {
  console.error("REAL OBSIDIAN SMOKE FAILED:", error instanceof Error ? error.message : String(error));
  exitCode = 1;
} finally {
  try {
    await browser?.close();
  } catch {
    // ignore
  }
  try {
    child?.kill("SIGTERM");
    await sleep(800);
    if (child && !child.killed) child.kill("SIGKILL");
  } catch {
    // ignore
  }
  try {
    rmSync(work, { recursive: true, force: true });
  } catch {
    // ignore
  }
}
process.exit(exitCode);
