import { describe, expect, it } from "vitest";
import {
  mergeSettings,
  providerKeyFor,
  secretIdForProvider,
  setProviderKey,
  settingsForStorage,
  type EvolucionSettings,
} from "../src/settingsModel";

describe("settings: prefs, secrets and storage", () => {
  it("sanitizes UI preference fields and defaults them", () => {
    const defaults = mergeSettings(null);
    expect(defaults.advancedMode).toBe(false);
    expect(defaults.handoffFontSize).toBe(12);
    expect(defaults.handoffColWidths).toBeNull();
    expect(defaults.remoteConsentHost).toBe("");

    const loaded = mergeSettings({
      advancedMode: true,
      handoffFontSize: 16,
      handoffColWidths: [76, 120, 130, 140, 180],
    });
    expect(loaded.advancedMode).toBe(true);
    expect(loaded.handoffFontSize).toBe(16);
    expect(loaded.handoffColWidths).toEqual([76, 120, 130, 140, 180]);

    const bad = mergeSettings({
      handoffFontSize: 99,
      handoffColWidths: [1, 2, 3],
    });
    expect(bad.handoffFontSize).toBe(12);
    expect(bad.handoffColWidths).toBeNull();
  });

  it("sanitizes the remote consent host", () => {
    expect(mergeSettings({ remoteConsentHost: "  API.OpenAI.com " }).remoteConsentHost).toBe("api.openai.com");
    expect(mergeSettings({ remoteConsentHost: 123 as unknown as string }).remoteConsentHost).toBe("");
  });

  it("never writes API keys to data.json payloads", () => {
    const settings = mergeSettings({
      apiKey: "legacy-key",
      providerKeys: { gemini: "sk-secret" },
      model: "gemini-2.5-flash",
      advancedMode: true,
    });
    const stored = settingsForStorage(settings);
    expect(stored).not.toHaveProperty("apiKey");
    expect(stored).not.toHaveProperty("providerKeys");
    expect(stored).toMatchObject({ model: "gemini-2.5-flash", advancedMode: true });
    expect(JSON.stringify(stored)).not.toContain("sk-secret");
    expect(JSON.stringify(stored)).not.toContain("legacy-key");
  });

  it("builds valid SecretStorage ids per provider", () => {
    expect(secretIdForProvider("gemini")).toBe("evolucion-ai-key-gemini");
    expect(secretIdForProvider("openrouter")).toBe("evolucion-ai-key-openrouter");
    expect(secretIdForProvider("My Provider!")).toBe("evolucion-ai-key-my-provider");
    expect(secretIdForProvider("")).toBe("evolucion-ai-key-custom");
    expect(secretIdForProvider("A_B")).toMatch(/^[a-z0-9-]+$/);
  });

  it("keeps keys per provider in memory and syncs the legacy active field", () => {
    const settings: EvolucionSettings = mergeSettings({
      baseUrl: "https://api.openai.com/v1",
    });
    setProviderKey(settings, "openai", "  sk-openai  ");
    expect(providerKeyFor(settings, "openai")).toBe("sk-openai");
    expect(settings.apiKey).toBe("sk-openai");
    setProviderKey(settings, "gemini", "AIza-gemini");
    expect(providerKeyFor(settings, "gemini")).toBe("AIza-gemini");
    expect(providerKeyFor(settings, "openai")).toBe("sk-openai");
    expect(settings.apiKey).toBe("sk-openai");
  });
});
