import type { StoryContext } from "@storybook/nextjs-vite";
import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import {
  ExperienceFeedback,
  ReportExperienceTotal,
} from "@/components/features/experience/experience-feedback.tsx";
import { EXPERIENCE_COPY } from "@/copy/features/experience/experience.ts";
import type { MonsterDamage } from "@/domain/features/experience/feedback-totals.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";
import { setBy } from "../../../shared/callbacks.ts";
import { StoryState } from "../../../shared/story-state.tsx";

type Snapshot = NonNullable<
  Parameters<typeof ReportExperienceTotal>[0]["snapshot"]
>;

const USER = USER_ID.parse("00000000-0000-4000-8000-000000000901");
const GLUTTON: MonsterDamage["monster"] = { id: "glutton", name: "Glutton" };
const CHECK_OFF = "Check off a task";
const SLAY = "Slay the glutton";
const CHECK_OFF_EXPERIENCE = 15;
const CHECK_OFF_HEALING = 2;
const CHECK_OFF_DAMAGE = 3;
const SLAYING_EXPERIENCE = 50;

const START: Snapshot = {
  user: USER,
  experience: 40,
  checkOffs: 3,
  wordSaves: 0,
  healing: 4,
  damage: [{ monster: GLUTTON, amount: 6 }],
  slain: [],
};

function checkedOff(before: Snapshot): Snapshot {
  const dealt = before.damage.reduce((sum, { amount }) => sum + amount, 0);
  return {
    ...before,
    experience: before.experience + CHECK_OFF_EXPERIENCE,
    checkOffs: before.checkOffs + 1,
    healing: before.healing + CHECK_OFF_HEALING,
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

// The header reports the account's totals after each save. The buttons stand
// in for a save that changes them, so the notice shows what changed.
function feedback(
  snapshot: Snapshot,
  change: (next: Snapshot) => void,
): JSX.Element {
  return (
    <ExperienceFeedback>
      <ReportExperienceTotal snapshot={snapshot} />
      <div className="flex gap-2">
        <Button onClick={setBy(checkedOff(snapshot), change)}>
          {CHECK_OFF}
        </Button>
        <Button onClick={setBy(slew(snapshot), change)}>{SLAY}</Button>
      </div>
    </ExperienceFeedback>
  );
}

// The notice that shows the experience, healing, and damage one save earned.
const meta = preview.meta({
  component: ExperienceFeedback,
  args: { children: null },
  render: () => <StoryState initial={START} view={feedback} />,
});

export const Quiet = meta.story({});

export const AfterCheckOff = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: CHECK_OFF }));
    await canvas.findByText(EXPERIENCE_COPY.worth(CHECK_OFF_EXPERIENCE));
  },
});

export const AfterSlaying = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: SLAY }));
    await canvas.findByText(EXPERIENCE_COPY.worth(SLAYING_EXPERIENCE));
  },
});
