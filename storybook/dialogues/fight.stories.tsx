import preview from "#.storybook/preview.tsx";
import { ACTIVITY } from "#storybook/shared/home.ts";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { click, opensConfirmation, opensDialog } from "#storybook/shared/open-dialog.ts";
import { ownPanelPage } from "#storybook/shared/site-page.tsx";
import { GUEST, HOST, MARLOW, SKIRMISH_VIEW } from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { t } from "#tests/shared/site-text.ts";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";

const OPEN_PANEL = click("button", t("skirmish.panel.open"));

const meta = preview.meta({
  component: OwnFight,
  decorators: [
    ownPanelPage(HOME, { label: t("fights.heading") }),
    withTimer(SKIRMISH_VIEW.schedule, { followsFight: true }),
  ],
  parameters: { layout: "fullscreen" },
  beforeEach: stopClock,
  args: {
    skirmish: { view: SKIRMISH_VIEW, viewer: HOST },
    activity: ACTIVITY,
    timeZone: "UTC",
  },
});

export const HostPanel = meta.story({
  play: opensDialog(t("skirmish.panel.label"), OPEN_PANEL),
});

export const TimerPanel = meta.story({
  play: opensDialog(
    t("skirmish.panel.label"),
    OPEN_PANEL,
    click("tab", t("skirmish.panel.tabNames.timer")),
  ),
});

/** A guest has only the timer, so the panel has no tabs. */
export const GuestPanel = meta.story({
  args: { skirmish: { view: SKIRMISH_VIEW, viewer: GUEST } },
  play: opensDialog(t("timer.panelLabel"), click("button", t("timer.openPanel"))),
});

export const Invite = meta.story({
  play: opensDialog(t("skirmish.invite"), click("button", t("skirmish.invite"))),
});

export const FleeAsHost = meta.story({
  play: opensConfirmation(t("skirmish.hostFlee.title"), click("button", t("fights.flee"))),
});

export const RemoveSomeone = meta.story({
  play: opensDialog(
    t("skirmish.removeSomeone"),
    OPEN_PANEL,
    click("button", t("skirmish.choosePerson")),
  ),
});

export const NobodyToRemove = meta.story({
  args: {
    skirmish: {
      view: { ...SKIRMISH_VIEW, fighters: [MARLOW] },
      viewer: HOST,
    },
  },
  play: opensDialog(
    t("skirmish.removeSomeone"),
    OPEN_PANEL,
    click("button", t("skirmish.choosePerson")),
  ),
});
