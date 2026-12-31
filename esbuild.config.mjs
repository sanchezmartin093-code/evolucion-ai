import esbuild from "esbuild";
import process from "process";
import { builtinModules } from "node:module";

const banner = `/*
Evolución AI — Obsidian plugin.
Source code: https://github.com/sanchezmartin093-code/evolucion-ai
Built with esbuild.
*/`;

const prod = process.argv[2] === "production";

const external = [
  "obsidian",
  "electron",
  "@codemirror/state",
  "@codemirror/view",
  "@codemirror/language",
  "@codemirror/autocomplete",
  "@codemirror/commands",
  "@codemirror/search",
  "@codemirror/lint",
  "@lezer/common",
  "@lezer/highlight",
  "@lezer/lr",
  ...builtinModules,
  ...builtinModules.map((m) => `node:${m}`),
];

const context = await esbuild.context({
  banner: { js: banner },
  entryPoints: ["src/main.ts"],
  bundle: true,
  external,
  format: "cjs",
  target: "es2022",
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  outfile: "main.js",
});

// Shared pure helpers for the mockup (demo/E2E), compiled from the same TS sources as the plugin.
const sharedContext = await esbuild.context({
  entryPoints: ["src/mockupShared.ts"],
  bundle: true,
  format: "iife",
  globalName: "EvolucionShared",
  target: "es2018",
  logLevel: "info",
  sourcemap: false,
  outfile: "mockup/shared.js",
});

if (prod) {
  await context.rebuild();
  await sharedContext.rebuild();
  await sharedContext.dispose();
  process.exit(0);
} else {
  await Promise.all([context.watch(), sharedContext.watch()]);
}
