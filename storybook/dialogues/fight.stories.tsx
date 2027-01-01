import preview from "#.storybook/preview.tsx";
import { ACTIVITY, HOME } from "#storybook/shared/home.ts";
import { click, opensConfirmation, opensDialog } from "#storybook/shared/open-dialog.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { HOST, MARLOW, SKIRMISH_PINS, SKIRMISH_VIEW } from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { t } from "#tests/shared/site-text.ts";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";

/** What happens now, above the widgets. */
const BAND = ["region", t("skirmish.phaseRound", { phase: "work", round: 3 })] as const;

/** Opens a widget from the list of them all, which shows it in a dialog. */
function opensWidget(
  widget: "monster" | "fighters" | "log" | "invite" | "host",
): ReturnType<typeof opensDialog> {
  const name = t(`skirmish.widgets.${widget}.name`);
  return opensDialog(name, click("button", name, ["table", t("home.all")]));
}

const meta = preview.meta({
  component: OwnFight,
  decorators: [sitePage({ label: t("fights.heading") })],
  parameters: { layout: "fullscreen" },
  beforeEach: stopClock,
  args: {
    skirmish: { view: SKIRMISH_VIEW, viewer: HOST },
    activity: ACTIVITY,
    home: HOME,
    pins: SKIRMISH_PINS,
    timeZone: "UTC",
  },
});

export const Invite = meta.story({
  play: opensDialog(t("skirmish.invite"), click("button", t("skirmish.invite"), BAND)),
});

export const FleeAsHost = meta.story({
  play: opensConfirmation(t("skirmish.hostFlee.title"), click("button", t("fights.flee"), BAND)),
});

export const RemoveSomeone = meta.story({
  play: opensDialog(t("skirmish.removeSomeone"), click("button", t("skirmish.choosePerson"))),
});

export const NobodyToRemove = meta.story({
  args: {
    skirmish: {
      view: { ...SKIRMISH_VIEW, fighters: [MARLOW] },
      viewer: HOST,
    },
  },
  play: opensDialog(t("skirmish.removeSomeone"), click("button", t("skirmish.choosePerson"))),
});

export const MonsterWidget = meta.story({ play: opensWidget("monster") });

export const FightersWidget = meta.story({ play: opensWidget("fighters") });

export const BattleLogWidget = meta.story({ play: opensWidget("log") });

export const InviteWidget = meta.story({ play: opensWidget("invite") });

export const HostControlsWidget = meta.story({ play: opensWidget("host") });
