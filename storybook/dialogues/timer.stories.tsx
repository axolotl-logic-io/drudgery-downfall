import preview from "#.storybook/preview.tsx";
import { ACTIVITY, HOME } from "#storybook/shared/home.ts";
import { click, opensDialog } from "#storybook/shared/open-dialog.ts";
import { signedInPage } from "#storybook/shared/site-page.tsx";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { t } from "#tests/shared/site-text.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";
import { HomePlaces } from "@/web/features/site/home-places.tsx";

const PAGE = signedInPage(<HomePlaces />);
const PANEL = click("button", t("timer.openPanel"));
const OBS_URL = click("button", t("timer.copyObsUrl"));

const meta = preview.meta({
  component: HomePage,
  parameters: { layout: "fullscreen" },
  beforeEach: stopClock,
  args: {
    activity: { ...ACTIVITY, skirmish: undefined },
    fight: undefined,
    home: HOME,
  },
});

export const Panel = meta.story({
  decorators: [PAGE, withTimer()],
  play: opensDialog(t("timer.panelLabel"), PANEL),
});

export const PanelWhileRunning = meta.story({
  decorators: [PAGE, withTimer(WORKING)],
  play: opensDialog(t("timer.panelLabel"), PANEL),
});

/** Someone in a live fight can't start or stop their own timer. */
export const PanelDuringFight = meta.story({
  decorators: [PAGE, withTimer(WORKING, { followsFight: true })],
  play: opensDialog(t("timer.panelLabel"), PANEL),
});

export const CopyObsUrl = meta.story({
  decorators: [PAGE, withTimer()],
  play: opensDialog(t("timer.copyObsUrl"), PANEL, OBS_URL),
});

/** A running timer also has a preview. */
export const CopyObsUrlWhileRunning = meta.story({
  decorators: [PAGE, withTimer(WORKING)],
  play: opensDialog(t("timer.copyObsUrl"), PANEL, OBS_URL),
});
