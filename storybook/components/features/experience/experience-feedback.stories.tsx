import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { StoryState } from "#storybook/shared/story-state.tsx";
import { t } from "#tests/shared/site-text.ts";
import type { MonsterDamage } from "@/domain/features/experience/feedback-totals.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { Button } from "@/web/base/button.tsx";
import {
  ExperienceFeedback,
  ReportExperienceTotal,
} from "@/web/features/experience/experience-feedback.tsx";

type Snapshot = NonNullable<Parameters<typeof ReportExperienceTotal>[0]["snapshot"]>;

const USER = USER_ID.parse("00000000-0000-4000-8000-000000000901");
const GLUTTON: MonsterDamage["monster"] = { id: "glutton", name: "Glutton" };
const CHECK_OFF = "Check off a task";
const SLAY = "Slay the glutton";
const CHECK_OFF_EXPERIENCE = 15;
const CHECK_OFF_GOLD = 8;
const CHECK_OFF_DAMAGE = 3;
const SLAYING_EXPERIENCE = 50;

const START: Snapshot = {
  user: USER,
  experience: 40,
  checkOffs: 3,
  wordSaves: 0,
  goldEarned: 4,
  damage: [{ monster: GLUTTON, amount: 6 }],
  slain: [],
};

function checkedOff(before: Snapshot): Snapshot {
  const dealt = before.damage.reduce((sum, { amount }) => sum + amount, 0);
  return {
    ...before,
    experience: before.experience + CHECK_OFF_EXPERIENCE,
    checkOffs: before.checkOffs + 1,
    goldEarned: before.goldEarned + CHECK_OFF_GOLD,
    damage: [{ monster: GLUTTON, amount: dealt + CHECK_OFF_DAMAGE }],
  };
}

function slew(before: Snapshot): Snapshot {
  const count = before.slain.reduce((sum, each) => sum + each.count, 0);
  return {
    ...before,
    experience: before.experience + SLAYING_EXPERIENCE,
    slain: [{ monster: GLUTTON, count: count + 1 }],
  };
}

function feedback(snapshot: Snapshot, change: (next: Snapshot) => void): JSX.Element {
  return (
    <ExperienceFeedback>
      <ReportExperienceTotal snapshot={snapshot} />
      <div className="flex gap-2">
        <Button
          onClick={(): void => {
            change(checkedOff(snapshot));
          }}
        >
          {CHECK_OFF}
        </Button>
        <Button
          onClick={(): void => {
            change(slew(snapshot));
          }}
        >
          {SLAY}
        </Button>
      </div>
    </ExperienceFeedback>
  );
}

const meta = preview.meta({
  component: ExperienceFeedback,
  args: { children: null },
  render: () => <StoryState initial={START} view={feedback} />,
});

export const Quiet = meta.story({});

export const AfterCheckOff = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: CHECK_OFF }));
    await canvas.findByText(t("experience.worth", { experience: CHECK_OFF_EXPERIENCE }));
  },
});

export const AfterSlaying = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: SLAY }));
    await canvas.findByText(t("experience.worth", { experience: SLAYING_EXPERIENCE }));
  },
});
