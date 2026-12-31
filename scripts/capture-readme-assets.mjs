#!/usr/bin/env node
/**
 * Captures the README screenshots/GIFs from a real, isolated Obsidian instance.
 * Uses only synthetic fictional data and a local mock OpenAI-compatible server.
 *
 * Usage: npm run build && node scripts/capture-readme-assets.mjs
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const assetsDir = join(root, "docs", "assets");
const port = Number(process.env.OBSIDIAN_CAPTURE_PORT || 9341);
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
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

/* ---------------- Synthetic demo data ---------------- */

const DEMO_INPUT = [
  "12/12 guardia: ingreso por dolor torácico opresivo. ECG supradesnivel ST V1-V4. Troponina I 2.3 ng/ml. Código infarto. Se realiza hemodinamia: lesión crítica DA, stent. Se inicia enoxaparina 40 mg y atorvastatina 80 mg.",
  "15/12: lúcido, Glasgow 15/15, eupneico en aire ambiente. TA 118/65 FC 72. Troponina I 0.2 ng/ml. Hb 12.8, plaquetas 210k, leucocitos 12.400, PCR 85. Se suspende heparina y cambia a enoxaparina. Hemocultivos x2 sin desarrollo.",
  "16/12: TAC tórax control muestra mejoría del infiltrado LID. Afebril. Continúa clopidogrel 75 mg. Pasa a sala.",
].join("\n");

const DEMO_GOMEZ_INPUT = [
  "Paciente: GÓMEZ, ANA.",
  "14/12 guardia: ingreso por tosproductiva y disnea. Diagnóstico presuntivo: neumonía adquirida en la comunidad. Radiografía de tórax: infiltrado en lóbulo inferior derecho. Se inicia ceftriaxona 1 g y claritromicina 500 mg.",
  "16/12: afebril, mejoría de la disnea. Continúa tratamiento. Pasa a sala.",
].join("\n");

const DEMO_LOPEZ_INPUT = [
  "Paciente: LÓPEZ, CARLOS.",
  "15/12 guardia: ingreso por dolor en hipocondrio derecho. Ecografía abdominal: colelitiasis aguda. Se inicia cefuroxima 1.5 g y metronidazol 500 mg. Pendiente cirugía.",
  "16/12: estable, continúa antibióticos.",
].join("\n");

const COLUMNS_PEREZ = {
  diagnostico: [
    "- INFARTO AGUDO DE MIOCARDIO CON SUPRADESNIVEL DEL ST",
    "- INFILTRADO LID EN MEJORÍA",
  ].join("\n"),
  evolucion: [
    "- NEUROLÓGICO: LÚCIDO, GLASGOW 15/15.",
    "- HEMODINÁMICO: EUPNEICO EN AIRE AMBIENTE. TA 118/65 FC 72.",
    "  * ECG 12/12: SUPRADESNIVEL ST V1-V4.",
    "  * HEMODINAMIA 12/12: LESIÓN CRÍTICA DA, STENT.",
    "  * TROPONINA I 12/12: 2.3 NG/ML; 15/12: 0.2 NG/ML.",
    "- RESPIRATORIO: AFEBRIL.",
    "  * TAC TÓRAX 16/12: MEJORÍA DEL INFILTRADO LID.",
    "- HEMATOLÓGICO:",
    "  * HEMOGRAMA 15/12: HB 12.8; PLAQUETAS 210K; LEUCOCITOS 12.400.",
    "- INFECCIOSO:",
    "  * PCR 15/12: 85.",
    "  * HEMOCULTIVOS 15/12: SIN DESARROLLO.",
    "- RENAL: SIN DATOS REGISTRADOS.",
    "- ABDOMEN: SIN DATOS REGISTRADOS.",
    "- QUIRÚRGICO: SIN DATOS REGISTRADOS.",
    "- METABÓLICO: SIN DATOS REGISTRADOS.",
  ].join("\n"),
  plan: [
    "- INFARTO AGUDO DE MIOCARDIO CON SUPRADESNIVEL DEL ST: ENOXAPARINA 40 MG; ATORVASTATINA 80 MG; CLOPIDOGREL 75 MG; PASA A SALA.",
    "- INFILTRADO LID EN MEJORÍA: CONTROL CLÍNICO.",
  ].join("\n"),
};

const COLUMNS_GOMEZ = {
  diagnostico: "- NEUMONÍA ADQUIRIDA EN LA COMUNIDAD",
  evolucion: [
    "- RESPIRATORIO: AFEBRIL, MEJORÍA DE LA DISNEA.",
    "  * RADIOGRAFÍA DE TÓRAX 14/12: INFILTRADO EN LÓBULO INFERIOR DERECHO.",
    "- INFECCIOSO: TOSPRODUCTIVA.",
  ].join("\n"),
  plan: "- NEUMONÍA ADQUIRIDA EN LA COMUNIDAD: CEFTRIAXONA 1 G; CLARITROMICINA 500 MG; PASA A SALA.",
};

const COLUMNS_LOPEZ = {
  diagnostico: "- COLELITIASIS AGUDA",
  evolucion: [
    "- ABDOMEN: DOLOR EN HIPOCONDRIO DERECHO. ESTABLE.",
    "  * ECOGRAFÍA ABDOMINAL 15/12: COLELITIASIS AGUDA.",
  ].join("\n"),
  plan: "- COLELITIASIS AGUDA: CEFUROXIMA 1.5 G; METRONIDAZOL 500 MG; PENDIENTE CIRUGÍA.",
};

const HANDOFF_PEREZ = {
  nombre: "PÉREZ, JUAN",
  edad: "72 AÑOS",
  ci: "3.456.789",
  fi: "12/12/2026",
  vvp: "12/12/2026",
  vvc: "SIN DATOS",
  svd: "SIN DATOS",
  sng: "SIN DATOS",
  diagnosticos: "- INFARTO AGUDO DE MIOCARDIO CON SUPRADESNIVEL DEL ST\n- INFILTRADO LID EN MEJORÍA",
  tratamiento: "- ENOXAPARINA 40 MG\n- ATORVASTATINA 80 MG\n- CLOPIDOGREL 75 MG",
  planes: "- PASA A SALA\n- CONTROL CLÍNICO",
};

const HANDOFF_GOMEZ = {
  nombre: "GÓMEZ, ANA",
  edad: "64 AÑOS",
  ci: "2.987.654",
  fi: "14/12/2026",
  vvp: "14/12/2026",
  vvc: "SIN DATOS",
  svd: "15/12/2026",
  sng: "SIN DATOS",
  diagnosticos: "- NEUMONÍA ADQUIRIDA EN LA COMUNIDAD",
  tratamiento: "- CEFTRIAXONA 1 G\n- CLARITROMICINA 500 MG",
  planes: "- PASA A SALA\n- CONTROL CLÍNICO",
};

const HANDOFF_LOPEZ = {
  nombre: "LÓPEZ, CARLOS",
  edad: "58 AÑOS",
  ci: "4.123.456",
  fi: "15/12/2026",
  vvp: "15/12/2026",
  vvc: "SIN DATOS",
  svd: "SIN DATOS",
  sng: "SIN DATOS",
  diagnosticos: "- COLELITIASIS AGUDA",
  tratamiento: "- CEFUROXIMA 1.5 G\n- METRONIDAZOL 500 MG",
  planes: "- PENDIENTE CIRUGÍA\n- CONTROL CLÍNICO",
};

/* ---------------- Mock OpenAI-compatible provider ---------------- */

const mockMode = { delayMs: 900 };
function startMockServer() {
  return new Promise((resolvePromise) => {
    const server = createServer((req, res) => {
      if (req.method === "OPTIONS") {
        res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" });
        res.end();
        return;
      }
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", async () => {
        let payload = {};
        try { payload = JSON.parse(body); } catch { /* ignore */ }
        const messages = Array.isArray(payload.messages) ? payload.messages : [];
        const system = typeof messages[0]?.content === "string" ? messages[0].content : "";
        const user = messages
          .slice(1)
          .map((m) => {
            if (typeof m.content === "string") return m.content;
            if (Array.isArray(m.content)) return m.content.map((p) => (p.type === "text" ? p.text : "")).join("\n");
            return "";
          })
          .join("\n");
        if (process.env.DEBUG_MOCK) console.log("MOCK", { system: system.slice(0, 100).replace(/\n/g, " "), user: user.slice(0, 60).replace(/\n/g, " ") });
        let result;
        if (/ENTREGA DE GUARDIA/i.test(system)) {
          if (/GÓMEZ/i.test(user)) result = HANDOFF_GOMEZ;
          else if (/LÓPEZ/i.test(user)) result = HANDOFF_LOPEZ;
          else result = HANDOFF_PEREZ;
        } else if (/acortar|acorta/i.test(system)) {
          result = { diagnostico: COLUMNS_PEREZ.diagnostico, evolucion: "- HEMODINÁMICO: ESTABLE.", plan: COLUMNS_PEREZ.plan };
        } else if (/GÓMEZ/i.test(user)) result = COLUMNS_GOMEZ;
        else if (/LÓPEZ/i.test(user)) result = COLUMNS_LOPEZ;
        else result = COLUMNS_PEREZ;
        await sleep(mockMode.delayMs);
        const content = typeof result === "string" ? result : JSON.stringify(result);
        const response = {
          id: "chatcmpl-demo",
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model: payload.model || "demo-model",
          choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
          usage: { prompt_tokens: 1240, completion_tokens: 520, total_tokens: 1760 },
        };
        res.writeHead(200, {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "x-ratelimit-limit-tokens": "1000000",
          "x-ratelimit-remaining-tokens": "998240",
        });
        res.end(JSON.stringify(response));
      });
    });
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolvePromise({ server, url: `http://127.0.0.1:${address.port}/v1` });
    });
  });
}

/* ---------------- Helpers ---------------- */

function run(command, args, opts = {}) {
  const result = spawnSync(command, args, { stdio: "pipe", encoding: "utf8", ...opts });
  if (result.status !== 0) {
    throw new Error(`${command} failed (${result.status}): ${result.stderr || result.stdout}`);
  }
  return result.stdout;
}

function pngBufferSize(path) {
  try { return readFileSync(path).length; } catch { return 0; }
}

function encodeGif({ framesDir, fps, width, out, maxBytes }) {
  const filters = [
    `fps=${fps}`,
    `scale=${width}:-1:flags=lanczos`,
    "split[s0][s1]",
    "[s0]palettegen=max_colors=128:stats_mode=diff[p]",
    "[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle",
  ].join(",").replace(/,split/, ",split");
  run("ffmpeg", [
    "-y",
    "-framerate", String(fps),
    "-i", join(framesDir, "%04d.jpg"),
    "-filter_complex", filters,
    "-loop", "0",
    out,
  ]);
  let size = pngBufferSize(out);
  if (maxBytes && size > maxBytes) {
    const retryWidth = Math.round(width * 0.86);
    const retryFps = Math.max(8, fps - 2);
    console.log(`  GIF ${out} is ${(size / 1024 / 1024).toFixed(2)} MB; re-encoding at ${retryWidth}px ${retryFps}fps`);
    run("ffmpeg", [
      "-y",
      "-framerate", String(fps),
      "-i", join(framesDir, "%04d.jpg"),
      "-filter_complex", [
        `fps=${retryFps}`,
        `scale=${retryWidth}:-1:flags=lanczos`,
        "split[s0][s1]",
        "[s0]palettegen=max_colors=96:stats_mode=diff[p]",
        "[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle",
      ].join(","),
      "-loop", "0",
      out,
    ]);
    size = pngBufferSize(out);
  }
  console.log(`  wrote ${out} (${(size / 1024).toFixed(0)} KB)`);
  return size;
}

function startFrameRecorder(page, framesDir, fps = 10) {
  mkdirSync(framesDir, { recursive: true });
  let stopped = false;
  let count = 0;
  const interval = 1000 / fps;
  const loop = (async () => {
    let next = Date.now();
    while (!stopped) {
      try {
        const buffer = await page.screenshot({ type: "jpeg", quality: 88 });
        writeFileSync(join(framesDir, `${String(count).padStart(4, "0")}.jpg`), buffer);
        count += 1;
      } catch {
        // page is closing
      }
      next += interval;
      const wait = Math.max(0, next - Date.now());
      if (wait > 0) await sleep(wait);
    }
  })();
  return {
    async stop() {
      stopped = true;
      await loop;
      return count;
    },
  };
}

async function scrollView(page, top) {
  await page.evaluate((value) => {
    const root = app.workspace.activeLeaf?.view?.contentEl;
    if (!root) return;
    const scroller = root.classList.contains("view-content") ? root : root.closest(".view-content") ?? root;
    scroller.scrollTop = value;
    scroller.dispatchEvent(new Event("scroll"));
  }, top);
  await sleep(160);
}

async function smoothScrollView(page, target, durationMs = 500) {
  const start = await page.evaluate(() => {
    const root = app.workspace.activeLeaf?.view?.contentEl;
    if (!root) return 0;
    const scroller = root.classList.contains("view-content") ? root : root.closest(".view-content") ?? root;
    return scroller.scrollTop;
  });
  const steps = Math.max(1, Math.round(durationMs / 30));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const value = Math.round(start + (target - start) * eased);
    await page.evaluate((v) => {
      const root = app.workspace.activeLeaf?.view?.contentEl;
      if (!root) return;
      const scroller = root.classList.contains("view-content") ? root : root.closest(".view-content") ?? root;
      scroller.scrollTop = v;
      scroller.dispatchEvent(new Event("scroll"));
    }, value);
    await sleep(30);
  }
}

async function generateLabReportImage(outPath) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 56px 64px; background: #ffffff; color: #17202a; font-family: -apple-system, "Helvetica Neue", Arial, sans-serif; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #24466f; padding-bottom: 22px; }
    .lab { font-size: 23px; font-weight: 800; letter-spacing: .04em; color: #24466f; }
    .sub { margin-top: 6px; font-size: 16px; color: #5b6b7d; }
    .tag { font-size: 15px; font-weight: 700; color: #9a3412; background: #fff1e8; padding: 9px 15px; border-radius: 999px; }
    .patient { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 28px; margin: 28px 0 30px; font-size: 18px; }
    .patient b { display: block; font-size: 13px; letter-spacing: .08em; color: #65758b; font-weight: 700; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; font-size: 18px; }
    th { text-align: left; font-size: 12px; letter-spacing: .09em; color: #65758b; text-transform: uppercase; border-bottom: 2px solid #d6dde6; padding: 0 10px 10px; }
    td { padding: 18px 10px; border-bottom: 1px solid #e6ebf1; }
    td.value { font-weight: 800; font-size: 20px; }
    td.high { color: #b42318; }
    .flag { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 5px; background: #fee4e2; color: #b42318; font-size: 12px; font-weight: 800; letter-spacing: .04em; vertical-align: middle; }
    .foot { margin-top: 32px; padding-top: 18px; border-top: 1px solid #d6dde6; font-size: 15px; color: #7a8796; display: flex; justify-content: space-between; }
    .fake { position: absolute; right: 64px; bottom: 20px; font-size: 13px; font-weight: 700; color: #b45309; letter-spacing: .08em; }
  </style></head><body>
    <div class="top">
      <div><div class="lab">LABORATORIO CLÍNICO</div><div class="sub">Informe de resultados · Único análisis</div></div>
      <div class="tag">DATOS FICTICIOS</div>
    </div>
    <div class="patient">
      <div><b>Paciente</b>PÉREZ, JUAN</div>
      <div><b>Fecha de extracción</b>15/12/2026</div>
      <div><b>Edad</b>72 años</div>
      <div><b>Nº de solicitud</b>DEMO-00124</div>
    </div>
    <table>
      <thead><tr><th>Determinación</th><th>Resultado</th><th>Unidad</th><th>Valor de referencia</th></tr></thead>
      <tbody>
        <tr><td>Troponina I</td><td class="value">0.2</td><td>ng/mL</td><td>&lt; 0.04</td></tr>
        <tr><td>Hemoglobina</td><td class="value">12.8</td><td>g/dL</td><td>12.0 – 16.0</td></tr>
        <tr><td>Plaquetas</td><td class="value">210.000</td><td>/µL</td><td>150.000 – 400.000</td></tr>
        <tr><td>Leucocitos</td><td class="value high">12.400 <span class="flag">↑</span></td><td>/µL</td><td>4.000 – 10.000</td></tr>
        <tr><td>PCR</td><td class="value high">85 <span class="flag">↑</span></td><td>mg/L</td><td>&lt; 5</td></tr>
      </tbody>
    </table>
    <div class="foot"><span>Página 1 de 1 · Informe sintético</span><span>Validado: Dr. Demo</span></div>
  </body></html>`);
  await page.screenshot({ path: outPath, type: "png" });
  await browser.close();
}

/* ---------------- Obsidian setup ---------------- */

async function setup() {
  const work = mkdtempSync(join(tmpdir(), "evolucion-capture-"));
  const userData = join(work, "user-data");
  const vault = join(work, "vault");
  const pluginDir = join(vault, ".obsidian", "plugins", manifest.id);
  mkdirSync(pluginDir, { recursive: true });
  mkdirSync(userData, { recursive: true });
  mkdirSync(assetsDir, { recursive: true });
  for (const file of ["main.js", "manifest.json", "styles.css"]) {
    cpSync(join(root, file), join(pluginDir, file));
  }
  const mock = await startMockServer();
  writeFileSync(
    join(pluginDir, "data.json"),
    JSON.stringify({
      baseUrl: mock.url,
      model: "demo-medgemma",
      language: "es",
      onboardingSeen: false,
      saveNote: false,
    }),
  );
  writeFileSync(join(vault, ".obsidian", "community-plugins.json"), JSON.stringify([manifest.id]));
  writeFileSync(join(vault, ".obsidian", "app.json"), JSON.stringify({ safeMode: false }));
  writeFileSync(join(vault, "Notas de guardia.md"), "# Notas de guardia\n\nVault sintético para capturas de README.\n");
  writeFileSync(
    join(userData, "obsidian.json"),
    JSON.stringify({ vaults: { capture: { path: vault, ts: Date.now(), open: true } }, cli: true }),
  );
  const child = spawn(binary, [`--user-data-dir=${userData}`, `--remote-debugging-port=${port}`, "--no-sandbox"], {
    stdio: "ignore",
  });
  let target;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      target = list.find((item) => item.type === "page" && /index\.html/i.test(item.url));
      if (target) break;
    } catch { /* not ready */ }
    await sleep(500);
  }
  if (!target) throw new Error("Obsidian did not expose a debuggable window");
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const pages = browser.contexts().flatMap((context) => context.pages());
  const page = pages.find((p) => /index\.html/i.test(p.url())) ?? pages[0];
  if (!page) throw new Error("No Obsidian page found over CDP");
  page.on("pageerror", (error) => console.error("PAGE ERROR:", String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") console.error("CONSOLE ERROR:", message.text());
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForFunction(() => Boolean(window.app?.plugins?.manifests), null, { timeout: 30000 });
  await page.evaluate(() => new Promise((resolveReady) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolveReady(); } };
    try { app.workspace?.onLayoutReady?.(finish); } catch { finish(); }
    setTimeout(finish, 6000);
  }));
  await sleep(1000);
  await page.evaluate(async (id) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      await app.plugins?.loadManifests?.();
      if (!app.plugins?.plugins?.[id]) {
        try { await app.plugins?.disablePlugin?.(id); } catch { /* ignore */ }
        try { app.plugins?.enabledPlugins?.delete?.(id); } catch { /* ignore */ }
        await wait(250);
        try { await app.plugins?.enablePluginAndSave?.(id); } catch { /* ignore */ }
      }
      if (!app.plugins?.plugins?.[id]) {
        await wait(400);
        try { await app.plugins?.loadPlugin?.(id); } catch { /* ignore */ }
      }
      for (let i = 0; i < 50 && !app.plugins?.plugins?.[id]; i++) await wait(100);
    } catch { /* ignore */ }
  }, manifest.id);
  await page.waitForFunction((id) => Boolean(window.app?.plugins?.plugins?.[id]), manifest.id, { timeout: 20000 });
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    try { app.changeTheme?.("obsidian"); } catch { /* ignore */ }
    try { localStorage.setItem("theme", "dark"); } catch { /* ignore */ }
    document.body.classList.remove("theme-light");
    document.body.classList.add("theme-dark");
    try { app.workspace.leftSplit?.collapse?.(); } catch { /* ignore */ }
    try { app.workspace.rightSplit?.collapse?.(); } catch { /* ignore */ }
    await wait(300);
  });
  return { child, browser, page, work, mock, vault };
}

async function cleanup(ctx, exitCode = 0) {
  try { await ctx.browser?.close(); } catch { /* ignore */ }
  try {
    ctx.child?.kill("SIGTERM");
    await sleep(800);
    if (ctx.child && !ctx.child.killed) ctx.child.kill("SIGKILL");
  } catch { /* ignore */ }
  try { ctx.mock?.server?.close(); } catch { /* ignore */ }
  try { rmSync(ctx.work, { recursive: true, force: true }); } catch { /* ignore */ }
  process.exit(exitCode);
}

/* ---------------- Obsidian interaction helpers ---------------- */

async function waitForProcessDone(page) {
  await sleep(180);
  await page.waitForFunction(() => {
    const root = app.workspace.activeLeaf?.view?.contentEl;
    const btn = root?.querySelector(".evolucion-toolbar button.mod-cta");
    const status = root?.querySelector(".evolucion-status")?.textContent ?? "";
    const cols = Array.from(root?.querySelectorAll(".evolucion-col-text") ?? []);
    return Boolean(btn) && !/Procesando/.test(btn.textContent ?? "") && !status.trim() && cols.every((c) => c.value.trim().length > 0);
  }, null, { timeout: 30000 });
  await sleep(250);
}

async function addBedAndProcess(page, patient, input) {
  await page.locator(".evolucion-bed-add").click();
  await sleep(450);
  await page.locator(".evolucion-patient-input").fill(patient);
  await page.locator(".evolucion-input").fill(input);
  await sleep(150);
  await page.locator(".evolucion-toolbar button.mod-cta").click();
  await waitForProcessDone(page);
}

async function captureOnboarding(page) {
  await page.waitForFunction(() => Boolean(document.querySelector(".evolucion-onboarding")), null, { timeout: 10000 }).catch(() => {});
  const hasModal = await page.evaluate(() => Boolean(document.querySelector(".evolucion-onboarding")));
  if (!hasModal) return false;
  await sleep(500);
  const out = join(assetsDir, "02-onboarding-setup.png");
  await page.screenshot({ path: out, type: "png" });
  console.log(`  wrote ${out} (${(pngBufferSize(out) / 1024).toFixed(0)} KB)`);
  const modalRect = await page.evaluate(() => {
    const content = document.querySelector(".evolucion-onboarding");
    const modal = content?.closest(".modal") ?? content?.parentElement;
    return modal?.getBoundingClientRect?.().toJSON?.() ?? null;
  });
  const isOpen = () => page.evaluate(() => Array.from(document.querySelectorAll(".modal-container")).some((el) => (el.textContent ?? "").includes("Primeros pasos")));
  await page.evaluate(() => {
    const content = document.querySelector(".evolucion-onboarding");
    const container = content?.closest(".modal-container");
    container?.querySelector(".modal-close-button")?.click?.();
  });
  await sleep(300);
  if (await isOpen()) {
    const rect = modalRect;
    if (rect) await page.mouse.click(rect.right - 18, rect.top + 18);
    await sleep(350);
  }
  if (await isOpen()) {
    await page.keyboard.press("Escape");
    await sleep(350);
  }
  if (await isOpen()) throw new Error("Could not close onboarding modal");
  return true;
}

/* ---------------- Capture ---------------- */

const ctx = await setup();
try {
  const { page, work, vault } = ctx;

  // 02 — Onboarding modal (captured before opening the panel).
  await captureOnboarding(page);

  // Open the plugin view.
  await page.evaluate(async (id) => {
    await app.commands.executeCommandById(id + ":open");
    await new Promise((r) => setTimeout(r, 1400));
  }, manifest.id);

  // Synthetic lab photo for input screens.
  const labPath = join(work, "laboratorio-demo.png");
  await generateLabReportImage(labPath);

  // Fill the first bed and attach the synthetic lab photo.
  await scrollView(page, 0);
  await page.locator(".evolucion-patient-input").fill("PÉREZ, JUAN");
  await page.locator(".evolucion-input").fill(DEMO_INPUT);
  await page.locator('input[type="file"].evolucion-visually-hidden').setInputFiles(labPath);
  await page.waitForFunction(() => Boolean(document.querySelector(".evolucion-thumb img")), null, { timeout: 15000 });
  await sleep(700);
  await scrollView(page, 0);

  // 03 — Input + attached synthetic lab photo + token/cost chip.
  {
    const out = join(assetsDir, "03-input-and-photos.png");
    await page.screenshot({ path: out, type: "png" });
    console.log(`  wrote ${out} (${(pngBufferSize(out) / 1024).toFixed(0)} KB)`);
  }

  // 01 — Hero workflow GIF: paste note + photo -> Process -> columns -> Copy.
  {
    const framesDir = join(work, "frames-01");
    const recorder = startFrameRecorder(page, framesDir, 10);
    await sleep(950);
    await page.locator(".evolucion-toolbar button.mod-cta").click();
    await waitForProcessDone(page);
    await sleep(350);
    await smoothScrollView(page, 385, 520);
    await sleep(1800);
    await page.locator('.evolucion-col[data-column="evolucion"] .evolucion-copy').click();
    await sleep(1300);
    await recorder.stop();
    const out = join(assetsDir, "01-hero-workflow.gif");
    encodeGif({ framesDir, fps: 10, width: 960, out, maxBytes: 2.5 * 1024 * 1024 });
  }

  // 04 — Inline review + history after a manual edit adds ungrounded data.
  {
    await page.locator(".evolucion-thumb-remove").click().catch(() => {});
    await sleep(350);
    await page.evaluate(() => {
      const root = app.workspace.activeLeaf?.view?.contentEl;
      const area = root?.querySelector('.evolucion-col[data-column="evolucion"] .evolucion-col-text');
      if (!area) return;
      const lines = area.value.split("\n");
      lines.splice(1, 0, "- TROPONINA 99.9 NG/ML");
      area.value = lines.join("\n");
      area.scrollTop = 0;
      area.dispatchEvent(new Event("input", { bubbles: true }));
      area.dispatchEvent(new Event("blur", { bubbles: true }));
    });
    await sleep(350);
    await page.locator(".evolucion-tool-toggle", { hasText: "Modo revisión" }).click();
    await page.locator(".evolucion-tool-toggle", { hasText: "Historial" }).click();
    await sleep(450);
    const resultsTop = await page.evaluate(() => {
      const root = app.workspace.activeLeaf?.view?.contentEl;
      const scroller = root?.classList.contains("view-content") ? root : root?.closest(".view-content") ?? root;
      const results = root?.querySelector(".evolucion-results");
      if (!scroller || !results) return 0;
      return Math.max(0, results.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 150);
    });
    await scrollView(page, resultsTop);
    await sleep(250);
    const out = join(assetsDir, "04-review-and-history.png");
    await page.screenshot({ path: out, type: "png" });
    console.log(`  wrote ${out} (${(pngBufferSize(out) / 1024).toFixed(0)} KB)`);
  }

  // 05 — Recorrida + Pendientes panes with a completed item (local edits only).
  {
    await page.locator(".evolucion-tool-toggle", { hasText: "Modo revisión" }).click();
    await page.locator(".evolucion-tool-toggle", { hasText: "Historial" }).click();
    await sleep(250);
    await page.locator(".evolucion-recorrida").fill("Agregar aspirina 100 mg.\nSolicitar ecografía abdominal.");
    const pendingInput = page.locator(".evolucion-pending-input");
    await pendingInput.fill("Solicitar ecografía abdominal");
    await pendingInput.press("Enter");
    await sleep(200);
    await pendingInput.fill("Control con cardiología");
    await pendingInput.press("Enter");
    await sleep(250);
    await page.locator(".evolucion-pending-check").first().click();
    await sleep(450);
    const extraTop = await page.evaluate(() => {
      const root = app.workspace.activeLeaf?.view?.contentEl;
      const scroller = root?.classList.contains("view-content") ? root : root?.closest(".view-content") ?? root;
      const extra = root?.querySelector(".evolucion-extra");
      if (!scroller || !extra) return 0;
      return Math.max(0, extra.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 70);
    });
    await scrollView(page, extraTop);
    await sleep(250);
    const out = join(assetsDir, "05-round-and-pendientes.png");
    await page.screenshot({ path: out, type: "png" });
    console.log(`  wrote ${out} (${(pngBufferSize(out) / 1024).toFixed(0)} KB)`);
  }

  // Prepare two more beds for the handoff table.
  await scrollView(page, 0);
  await addBedAndProcess(page, "GÓMEZ, ANA", DEMO_GOMEZ_INPUT);
  await addBedAndProcess(page, "LÓPEZ, CARLOS", DEMO_LOPEZ_INPUT);

  // 06 — Handoff view: Generate + actions menu.
  {
    mockMode.delayMs = 520;
    await page.evaluate(async (id) => {
      await app.commands.executeCommandById(id + ":open-handoff");
      await new Promise((r) => setTimeout(r, 1600));
    }, manifest.id);
    await page.waitForFunction(() => document.querySelectorAll(".evolucion-handoff-row").length >= 3, null, { timeout: 15000 });
    await sleep(500);
    const framesDir = join(work, "frames-06");
    const recorder = startFrameRecorder(page, framesDir, 10);
    await sleep(900);
    await page.locator(".evolucion-handoff-actions button.mod-cta").click();
    await sleep(200);
    await page.waitForFunction(() => {
      const status = document.querySelector(".evolucion-handoff-status")?.textContent ?? "";
      return /Entrega generada/.test(status);
    }, null, { timeout: 20000 });
    await sleep(1700);
    await page.locator(".evolucion-handoff-copy").click();
    await sleep(1300);
    await recorder.stop();
    const out = join(assetsDir, "06-handoff-export.gif");
    encodeGif({ framesDir, fps: 10, width: 960, out, maxBytes: 1.5 * 1024 * 1024 });
  }

  // 07 — Mobile composition (real Obsidian panel + handoff at phone size).
  {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.mouse.move(4, 4);
    await page.evaluate(() => document.body.classList.remove("show-ribbon"));
    await sleep(300);
    await page.evaluate(async (id) => {
      await app.commands.executeCommandById(id + ":open");
      const leaf = app.workspace.getLeavesOfType("evolucion-ai-view")[0];
      if (leaf) { await app.workspace.revealLeaf(leaf); app.workspace.setActiveLeaf(leaf); }
      await new Promise((r) => setTimeout(r, 1100));
    }, manifest.id);
    // Show the example bed results on the mobile result tab.
    await page.evaluate(() => {
      const first = Array.from(document.querySelectorAll(".evolucion-bed")).find((el) => /PÉREZ|C1|Ejemplo/i.test(el.textContent ?? ""));
      first?.click?.();
    });
    await sleep(700);
    await page.locator('.evolucion-nav-btn[data-nav="evolucion"]').click({ timeout: 5000 }).catch(() => {});
    await sleep(800);
    await page.evaluate(() => {
      const leaf = app.workspace.getLeavesOfType("evolucion-ai-view")[0];
      const root = leaf?.view?.contentEl;
      const scroller = root?.classList.contains("view-content") ? root : root?.closest(".view-content") ?? root;
      if (scroller) { scroller.scrollTop = 0; scroller.dispatchEvent(new Event("scroll")); }
    });
    await sleep(300);
    const mobilePanel = join(work, "mobile-panel.png");
    {
      const clip = await page.evaluate(() => {
        const leaf = app.workspace.getLeavesOfType("evolucion-ai-view")[0];
        const root = leaf?.view?.contentEl;
        const scroller = root?.classList.contains("view-content") ? root : root?.closest(".view-content") ?? root;
        const rect = (scroller ?? root)?.getBoundingClientRect?.();
        console.log("MOBILE PANEL RECT", JSON.stringify({ rect, viewport: [innerWidth, innerHeight], leaves: app.workspace.getLeavesOfType("evolucion-ai-view").length, active: app.workspace.activeLeaf?.view?.getViewType?.() }));
        return rect && rect.width > 10 && rect.height > 10
          ? { x: Math.max(0, rect.x), y: Math.max(0, rect.y), width: Math.min(Math.round(rect.width), innerWidth - Math.max(0, rect.x)), height: Math.min(Math.round(rect.height), innerHeight - Math.max(0, rect.y)) }
          : null;
      });
      console.log("MOBILE PANEL CLIP", JSON.stringify(clip));
      await page.screenshot({ path: mobilePanel, type: "png", ...(clip ? { clip } : {}) });
    }

    await page.evaluate(async (id) => {
      await app.commands.executeCommandById(id + ":open-handoff");
      const leaf = app.workspace.getLeavesOfType("evolucion-ai-entrega")[0];
      if (leaf) { await app.workspace.revealLeaf(leaf); app.workspace.setActiveLeaf(leaf); }
      await new Promise((r) => setTimeout(r, 1300));
    }, manifest.id);
    await page.waitForFunction(() => document.querySelectorAll(".evolucion-handoff-row").length >= 3, null, { timeout: 10000 });
    await page.mouse.move(4, 4);
    await sleep(900);
    const mobileHandoff = join(work, "mobile-handoff.png");
    {
      const clip = await page.evaluate(() => {
        const leaf = app.workspace.getLeavesOfType("evolucion-ai-entrega")[0];
        const root = leaf?.view?.contentEl;
        const rect = root?.getBoundingClientRect?.();
        console.log("MOBILE HANDOFF RECT", JSON.stringify({ rect, viewport: [innerWidth, innerHeight] }));
        return rect && rect.width > 10 && rect.height > 10
          ? { x: Math.max(0, rect.x), y: Math.max(0, rect.y), width: Math.min(Math.round(rect.width), innerWidth - Math.max(0, rect.x)), height: Math.min(Math.round(rect.height), innerHeight - Math.max(0, rect.y)) }
          : null;
      });
      console.log("MOBILE HANDOFF CLIP", JSON.stringify(clip));
      await page.screenshot({ path: mobileHandoff, type: "png", ...(clip ? { clip } : {}) });
    }

    // Compose both phone views onto one dark canvas for the README.
    const compose = await chromium.launch({ headless: true });
    const cp = await compose.newPage({ viewport: { width: 872, height: 940 }, deviceScaleFactor: 1 });
    const toDataUrl = (path) => `data:image/png;base64,${readFileSync(path).toString("base64")}`;
    await cp.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      * { box-sizing: border-box; }
      body { margin: 0; padding: 26px 24px 22px; background: #17181c; color: #e7e9ee; font-family: -apple-system, "Helvetica Neue", Arial, sans-serif; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
      figure { margin: 0; }
      .frame { border: 1px solid #343740; border-radius: 18px; overflow: hidden; background: #1c1d22; box-shadow: 0 12px 30px rgba(0,0,0,.35); }
      img { display: block; width: 100%; height: auto; }
      figcaption { margin-top: 10px; text-align: center; font-size: 15px; font-weight: 600; color: #aeb5c2; letter-spacing: .01em; }
    </style></head><body>
      <div class="grid">
        <figure><div class="frame"><img src="${toDataUrl(mobilePanel)}" alt=""></div><figcaption>Panel por cama</figcaption></figure>
        <figure><div class="frame"><img src="${toDataUrl(mobileHandoff)}" alt=""></div><figcaption>Entrega de guardia</figcaption></figure>
      </div>
    </body></html>`);
    const out = join(assetsDir, "07-mobile-overview.png");
    await cp.screenshot({ path: out, type: "png", fullPage: true });
    console.log(`  wrote ${out} (${(pngBufferSize(out) / 1024).toFixed(0)} KB)`);
    await compose.close();
  }

  // Report sizes.
  const files = readdirSync(assetsDir).sort();
  console.log("Assets:");
  for (const file of files) {
    console.log(`  ${file}: ${(pngBufferSize(join(assetsDir, file)) / 1024).toFixed(0)} KB`);
  }
} catch (error) {
  console.error("CAPTURE FAILED:", error);
  await cleanup(ctx, 1);
}
await cleanup(ctx, 0);
