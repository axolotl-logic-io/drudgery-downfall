import { defineMain } from "@storybook/nextjs-vite/node";
import tailwindcss from "@tailwindcss/vite";
import type { InlineConfig } from "vite";
import { componentAuditPlugin } from "./component-tree/component-audit-plugin.ts";
import { storybookServerActionsPlugin } from "./server-actions-plugin.ts";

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
        storybookServerActionsPlugin(),
        componentAuditPlugin(),
        tailwindcss(),
      ],
    };
  },
});
