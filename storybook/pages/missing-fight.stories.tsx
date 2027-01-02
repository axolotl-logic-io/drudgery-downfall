import preview from "#.storybook/preview.tsx";
import { t } from "#samples/site-text.ts";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { MissingSkirmish } from "@/web/features/skirmishes/missing-skirmish.tsx";

const meta = preview.meta({
  component: MissingSkirmish,
  decorators: [sitePage(HOME, { label: t("fights.heading") })],
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({});
