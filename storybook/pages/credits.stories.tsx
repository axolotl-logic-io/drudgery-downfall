import preview from "#.storybook/preview.tsx";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { CreditsPage } from "@/web/features/site/credits-page.tsx";

const meta = preview.meta({
  component: CreditsPage,
  decorators: [sitePage({ label: t("credits.heading") })],
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({});
