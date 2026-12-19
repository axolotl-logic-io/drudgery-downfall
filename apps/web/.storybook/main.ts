import { defineMain } from "@storybook/nextjs-vite/node";
import tailwindcss from "@tailwindcss/vite";
import type { InlineConfig } from "vite";

export default defineMain({
  stories: ["../src/**/*.stories.tsx"],
  addons: ["@storybook/addon-a11y", "@storybook/addon-docs"],
  framework: "@storybook/nextjs-vite",
  staticDirs: ["../public"],
  viteFinal(config: InlineConfig): InlineConfig {
    return {
      ...config,
      plugins: [...(config.plugins ?? []), tailwindcss()],
    };
  },
});
