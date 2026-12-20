// `mise run //apps/web:test:stories`: renders every story in Chromium as a
// test. A story fails when it throws, when its play function fails, or when
// axe-core finds an accessibility violation in it, since
// .storybook/preview.tsx sets the a11y addon's test to "error". The stories
// run in the default theme; the theme-tokens UI integration test checks each
// theme's contrast.
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { defineConfig } from "vitest/config";
import { playwrightProvider } from "./vitest.browser-provider.mts";

// The Storybook plugin lives in a project of its own: its Next.js transform
// can't read the TypeScript of .mts files, such as the test reporters, which
// the root config loads.
export default defineConfig({
  test: {
    projects: [
      {
        plugins: [storybookTest({ configDir: ".storybook" })],
        resolve: {
          tsconfigPaths: true,
        },
        test: {
          name: "stories",
          browser: {
            enabled: true,
            headless: true,
            provider: playwrightProvider(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
