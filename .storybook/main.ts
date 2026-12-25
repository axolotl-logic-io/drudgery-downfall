import { defineMain } from "@storybook/nextjs-vite/node";
import tailwindcss from "@tailwindcss/vite";
import { type InlineConfig, mergeConfig } from "vite";
import { compiledReactPlugin } from "./compiled-react-plugin.ts";
import { mockServerActionsPlugin } from "./server-actions-plugin.ts";

// The React that Storybook's Next.js framework renders with. In the story
// tests the framework redirects "react" to a file, and an import of
// "react/compiler-runtime", which compiled components make, would become a
// path inside that file.
const COMPILER_RUNTIME = {
  find: /^react\/compiler-runtime$/u,
  replacement: "next/dist/compiled/react/compiler-runtime",
};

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
    return mergeConfig(config, {
      plugins: [
        compiledReactPlugin(),
        mockServerActionsPlugin({
          mockImport: 'import { fn } from "storybook/test";',
          mock: "fn",
          caller: "story",
        }),
        tailwindcss(),
      ],
      resolve: { alias: [COMPILER_RUNTIME] },
    });
  },
});
