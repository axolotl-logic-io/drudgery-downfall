import preview from "#.storybook/preview.tsx";
import { topSitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { PageNotFound } from "@/web/features/site/page-not-found.tsx";

const meta = preview.meta({
  component: PageNotFound,
  decorators: [topSitePage()],
  parameters: { layout: "fullscreen" },
  args: { message: t("problems.pageNotFound") },
});

export const Default = meta.story({});
