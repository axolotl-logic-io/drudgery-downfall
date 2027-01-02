import preview from "#.storybook/preview.tsx";
import { t } from "#samples/site-text.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { PageNotFound } from "@/web/features/site/page-not-found.tsx";

const meta = preview.meta({
  component: PageNotFound,
  decorators: [sitePage()],
  parameters: { layout: "fullscreen" },
  args: { message: t("problems.pageNotFound") },
});

export const Default = meta.story({});
