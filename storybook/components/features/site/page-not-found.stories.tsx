import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";

const meta = preview.meta({
  component: PageNotFound,
  args: { message: t("problems.pageNotFound") },
});

export const Default = meta.story({});
