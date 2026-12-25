import { defineMain } from "@storybook/nextjs-vite/node";
import tailwindcss from "@tailwindcss/vite";
import type { InlineConfig } from "vite";
import { mockServerActionsPlugin } from "./server-actions-plugin.ts";

export default defineMain({
  stories: ["../storybook/**/*.stories.tsx"],
  addons: [
    "@storybook/addon-a11y",
    "@storybook/addon-docs",
    "@storybook/addon-vitest",
  ],
  framework: "@storybook/nextjs-vite",
  staticDirs: ["../public"],
  viteFinal(config: InlineConfig): InlineConfig {
    return {
      ...config,
      plugins: [
        ...(config.plugins ?? []),
        mockServerActionsPlugin({
          mockImport: 'import { fn } from "storybook/test";',
          mock: "fn",
          caller: "story",
        }),
        tailwindcss(),
      ],
    };
  },
});
