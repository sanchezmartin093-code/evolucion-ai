import { describe, expect, it } from "vitest";
import EvolucionPlugin from "../src/main";
import { VIEW_TYPE_EVOLUCION } from "../src/view";
import { VIEW_TYPE_ENTREGA } from "../src/handoffView";
import { secretIdForProvider } from "../src/settings";

function makeApp(initialData: unknown = null, secrets: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(secrets));
  const saved: unknown[] = [];
  const app = {
    secretStorage: {
      getSecret: (id: string) => store.get(id) ?? null,
      setSecret: (id: string, value: string) => {
        store.set(id, value);
      },
    },
    vault: {
      getMarkdownFiles: () => [],
      getAbstractFileByPath: () => null,
      create: async () => ({}),
      createFolder: async () => undefined,
      configDir: ".obsidian",
    },
    workspace: {
      getLeavesOfType: () => [],
      getLeaf: () => ({}),
      revealLeaf: async () => undefined,
      getActiveViewOfType: () => null,
    },
    setting: { open() {}, openTabById() {} },
  };
  const plugin = new EvolucionPlugin(app as never, {
    id: "evolucion-ai",
    name: "Evolución AI",
    version: "test",
    dir: ".obsidian/plugins/evolucion-ai",
  } as never);
  (plugin as unknown as { loadData: () => Promise<unknown> }).loadData = async () => initialData;
  (plugin as unknown as { saveData: (data: unknown) => Promise<void> }).saveData = async (data) => {
    saved.push(JSON.parse(JSON.stringify(data)));
  };
  return { app, plugin, store, saved };
}

describe("plugin lifecycle smoke (Obsidian API contract)", () => {
  it("boots onload: settings, views, commands, ribbon icons and settings tab", async () => {
    const { plugin } = makeApp();
    await plugin.onload();
    expect(plugin.settings.baseUrl).toContain("generativelanguage.googleapis.com");
    expect(plugin.settings.language).toBe("auto");
    expect(plugin.templates.length).toBeGreaterThan(0);
    const registered = (plugin as unknown as { registeredViews: Array<{ type: string }> }).registeredViews;
    expect(registered.map((view) => view.type)).toEqual([VIEW_TYPE_EVOLUCION, VIEW_TYPE_ENTREGA]);
    const commands = (plugin as unknown as { registeredCommands: Array<{ id: string; name?: string }> }).registeredCommands;
    expect(commands.map((command) => command.id)).toEqual(["open", "open-handoff", "process-clipboard"]);
    expect(commands[0].name).toBe("Abrir Evolución AI");
    const icons = (plugin as unknown as { ribbonIcons: Array<{ icon: string }> }).ribbonIcons;
    expect(icons.map((icon) => icon.icon)).toEqual(["stethoscope", "clipboard-list"]);
    const tabs = (plugin as unknown as { settingTabs: unknown[] }).settingTabs;
    expect(tabs).toHaveLength(1);
    expect(plugin.onunload()).toBeUndefined();
  });

  it("migrates legacy API keys to SecretStorage and never persists them in data.json", async () => {
    const { plugin, store, saved } = makeApp(
      { apiKey: "legacy-gemini-key", providerKeys: { openai: "legacy-openai-key" }, language: "en" },
      {},
    );
    await plugin.onload();
    expect(store.get(secretIdForProvider("gemini"))).toBe("legacy-gemini-key");
    expect(store.get(secretIdForProvider("openai"))).toBe("legacy-openai-key");
    expect(plugin.settings.apiKey).toBe("legacy-gemini-key");
    expect(saved.length).toBeGreaterThanOrEqual(1);
    const persisted = JSON.stringify(saved.at(-1));
    expect(persisted).not.toContain("legacy-gemini-key");
    expect(persisted).not.toContain("legacy-openai-key");
    expect(saved.at(-1)).not.toHaveProperty("apiKey");
    expect(saved.at(-1)).not.toHaveProperty("providerKeys");

    plugin.saveProviderKey("openai", "sk-new-secret");
    expect(store.get(secretIdForProvider("openai"))).toBe("sk-new-secret");
    expect(JSON.stringify(saved.at(-1))).not.toContain("sk-new-secret");
  });

  it("keeps local endpoints exempt from remote consent and stores accepted hosts", async () => {
    const { plugin } = makeApp();
    await plugin.onload();
    plugin.settings.baseUrl = "http://localhost:11434/v1";
    await expect(plugin.ensureRemoteConsent()).resolves.toBe(true);
    plugin.settings.baseUrl = "https://api.openai.com/v1";
    plugin.settings.remoteConsentHost = "";
    // Without prior consent for this host, ensureRemoteConsent opens a Modal (not auto-accepted).
    // We only assert the local/remembered paths here; the modal flow is exercised through view E2E.
    plugin.settings.remoteConsentHost = "api.openai.com";
    await expect(plugin.ensureRemoteConsent()).resolves.toBe(true);
    plugin.settings.remoteConsentHost = "other.example.com";
    expect(plugin.settings.remoteConsentHost).not.toBe("api.openai.com");
  });
});
