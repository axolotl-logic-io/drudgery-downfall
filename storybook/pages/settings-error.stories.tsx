import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { topSitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { SettingsError } from "@/web/features/accounts/settings-error.tsx";

const meta = preview.meta({
  component: SettingsError,
  decorators: [topSitePage({ label: t("settings.heading") })],
  parameters: { layout: "fullscreen" },
  args: { error: new Error("Unexpected failure"), retry: fn() },
});

export const Default = meta.story({});
