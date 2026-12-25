import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/nextjs-vite";
import type { PartialStoryFn } from "storybook/internal/csf";
import { SiteStory } from "./site-story.tsx";
import { DOCS_THEME } from "./site-theme.ts";
import "@/app/globals.css";

export default definePreview({
  addons: [addonA11y(), addonDocs()],
  tags: ["autodocs"],
  decorators: [
    (Story: PartialStoryFn) => (
      <SiteStory>
        <Story />
      </SiteStory>
    ),
  ],
  parameters: {
    a11y: { test: "error" },
    docs: { theme: DOCS_THEME },
    nextjs: { appDirectory: true },
    controls: {
      matchers: {
        color: /(?:background|color)$/iu,
        date: /Date$/u,
      },
    },
    viewport: {
      options: {
        phone: {
          name: "Phone (320 px)",
          styles: { width: "320px", height: "720px" },
        },
        desktop: {
          name: "Desktop",
          styles: { width: "1280px", height: "900px" },
        },
      },
    },
  },
});
