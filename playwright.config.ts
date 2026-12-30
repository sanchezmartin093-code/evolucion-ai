import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:8123",
    permissions: ["clipboard-read", "clipboard-write"],
    acceptDownloads: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "python3 -m http.server 8123 --directory mockup",
      url: "http://127.0.0.1:8123/panel.html",
      reuseExistingServer: true,
      timeout: 20_000,
      stdout: "ignore",
      stderr: "ignore",
    },
    {
      command: "python3 -m http.server 8124 --directory .",
      url: "http://127.0.0.1:8124/styles.css",
      reuseExistingServer: true,
      timeout: 20_000,
      stdout: "ignore",
      stderr: "ignore",
    },
  ],
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 412, height: 924 },
      },
    },
  ],
});
