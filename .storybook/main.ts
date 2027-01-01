import { defineMain } from "@storybook/nextjs-vite/node";
import tailwindcss from "@tailwindcss/vite";
import { type InlineConfig, mergeConfig } from "vite";
import { compiledReactPlugin } from "./compiled-react-plugin.mts";
import { NEXT_INTL_SERVER } from "./next-intl-server-alias.mts";
import { reviewListPlugin } from "./review-list.mts";
import { mockServerActionsPlugin } from "./server-actions-plugin.mts";

// Storybook's Next.js framework redirects "react" to a file, which breaks the
// compiled components' import of "react/compiler-runtime".
const COMPILER_RUNTIME = {
  find: /^react\/compiler-runtime$/u,
  replacement: "next/dist/compiled/react/compiler-runtime",
};

export default defineMain({
  stories: ["../storybook/**/*.stories.tsx"],
  addons: ["@storybook/addon-a11y", "@storybook/addon-docs", "@storybook/addon-vitest"],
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
        reviewListPlugin(),
      ],
      resolve: { alias: [COMPILER_RUNTIME, NEXT_INTL_SERVER] },
    });
  },
});
