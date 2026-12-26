import { mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { setAnalyticsAction } from "@/actions/features/analytics/analytics-setting-action.ts";
import { AnalyticsSettings } from "@/components/features/analytics/settings-analytics.tsx";

const meta = preview.meta({
  component: AnalyticsSettings,
  args: {
    isOn: true,
    isAdmin: false,
  },
});

export const Default = meta.story({});

export const Off = meta.story({ args: { isOn: false } });

export const Admin = meta.story({ args: { isAdmin: true } });

export const SwitchFailed = meta.story({
  beforeEach: (): void => {
    mocked(setAnalyticsAction).mockRejectedValueOnce(new Error("No answer"));
  },
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("switch", { name: t("analytics.switchLabel") }),
    );
    await canvas.findByRole("alert");
  },
});
