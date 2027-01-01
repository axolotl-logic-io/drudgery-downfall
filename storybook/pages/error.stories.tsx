import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { topSitePage } from "#storybook/shared/site-page.tsx";
import { PageError } from "@/web/features/site/page-error.tsx";

const meta = preview.meta({
  component: PageError,
  decorators: [topSitePage()],
  parameters: { layout: "fullscreen" },
  args: { error: new Error("Unexpected failure"), onRetry: fn() },
});

export const Default = meta.story({});
