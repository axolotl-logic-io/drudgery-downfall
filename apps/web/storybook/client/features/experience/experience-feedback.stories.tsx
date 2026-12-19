import type { StoryContext } from "@storybook/nextjs-vite";
import type { JSX } from "react";
import {
  ExperienceFeedback,
  ReportExperienceTotal,
} from "@/client/features/experience/experience-feedback.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import type { MonsterDamage } from "@/shared/contracts/experience/feedback-totals.ts";
import { USER_ID } from "@/shared/domain/ids.ts";
import preview from "../../../../.storybook/preview.tsx";
import { setBy } from "../../../fixtures/callbacks.ts";
import { StoryState } from "../../../fixtures/story-state.tsx";

type Snapshot = NonNullable<
  Parameters<typeof ReportExperienceTotal>[0]["snapshot"]
>;

const USER = USER_ID.parse("00000000-0000-4000-8000-000000000901");
const GHOUL: MonsterDamage["monster"] = { id: "ghoul", name: "Ghoul" };
const CHECK_OFF = "Check off a task";
const SLAY = "Slay the ghoul";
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
  damage: [{ monster: GHOUL, amount: 6 }],
  slain: [],
};

function checkedOff(before: Snapshot): Snapshot {
  const dealt = before.damage.reduce((sum, { amount }) => sum + amount, 0);
  return {
    ...before,
    experience: before.experience + CHECK_OFF_EXPERIENCE,
    checkOffs: before.checkOffs + 1,
    healing: before.healing + CHECK_OFF_HEALING,
    damage: [{ monster: GHOUL, amount: dealt + CHECK_OFF_DAMAGE }],
  };
}

function slew(before: Snapshot): Snapshot {
  const count = before.slain.reduce((sum, each) => sum + each.count, 0);
  return {
    ...before,
    experience: before.experience + SLAYING_EXPERIENCE,
    slain: [{ monster: GHOUL, count: count + 1 }],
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
  title: "Features/Experience/Experience Feedback",
  component: ExperienceFeedback,
  tags: ["autodocs"],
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
  },
});

export const AfterSlaying = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: SLAY }));
  },
});
