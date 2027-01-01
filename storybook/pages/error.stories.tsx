import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { barePage, topSitePage } from "#storybook/shared/site-page.tsx";
import { PageError } from "@/web/features/site/page-error.tsx";

const meta = preview.meta({
  component: PageError,
  parameters: { layout: "fullscreen" },
  args: { error: new Error("Unexpected failure"), onRetry: fn() },
});

export const Default = meta.story({ decorators: [topSitePage()] });

/** What `global-error.tsx` shows when the site's layout fails, and its header with it. */
export const WithoutHeader = meta.story({ decorators: [barePage] });
