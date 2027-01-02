import fs from "node:fs";
import { chromium, defineConfig } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 4173);

// Nếu máy chưa tải đúng bản Chromium của Playwright thì dùng trình duyệt hệ thống (nếu có).
function resolveExecutablePath() {
  if (process.env.PLAYWRIGHT_CHROME) {
    return process.env.PLAYWRIGHT_CHROME;
  }
  if (fs.existsSync(chromium.executablePath())) {
    return undefined;
  }
  for (const candidate of ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

const executablePath = resolveExecutablePath();

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${port}/so-kep/`,
    trace: "off",
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    {
      name: "mobile-360",
      use: { viewport: { width: 360, height: 800 } },
    },
    {
      name: "desktop-1360",
      use: { viewport: { width: 1360, height: 900 } },
    },
  ],
  webServer: {
    command: `node tests/e2e/serve-dist.mjs dist`,
    url: `http://127.0.0.1:${port}/so-kep/`,
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
