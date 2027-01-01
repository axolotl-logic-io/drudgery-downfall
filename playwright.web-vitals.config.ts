import { defineConfig, devices } from "@playwright/test";
import playwrightConfig from "./playwright.config.ts";

// `npx measure-web-vitals` runs this. These measurements pass or fail nothing,
// so they stay out of `npx playwright test`.
export default defineConfig({
  ...playwrightConfig,
  testDir: "./tests/runners/web-vitals",
  fullyParallel: false,
  // Two pages at once would slow each other down.
  workers: 1,
  use: { ...playwrightConfig.use, trace: "off" },
  projects: [
    { name: "phone", use: devices["Pixel 7"] },
    { name: "desktop", use: devices["Desktop Chrome"] },
  ],
});
