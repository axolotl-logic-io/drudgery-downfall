import type { ComponentProps, JSX } from "react";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { quickAdd } from "#tests/runners/vitest/browser/shared/parts/quick-add/browser.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { QuickAddGoal } from "@/domain/features/quick-add/quick-add.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";
import { PageHeader, SiteLinks } from "@/web/features/site/page-header.tsx";
import { SitePanel } from "@/web/features/site/site-panel.tsx";

const TASKS_ID = PASSAGE_ID.parse("6b778253-0b8a-4c2f-9072-3768bccb3e56");
const HABITS_ID = PASSAGE_ID.parse("0b1f6f0e-5d0c-4b7e-9a53-2f1f6f3f7a11");
const PASSAGES: QuickAddGoal["passages"] = [
  { id: HABITS_ID, name: null, type: "habit" },
  { id: TASKS_ID, name: null, type: "task" },
];

/** A Friday, and the day after it in an earlier time zone. */
const FRIDAY = 5;
const SATURDAY = 6;

const OTHER_GOAL: QuickAddGoal = {
  id: GOAL_ID.parse("22222222-2222-4222-8222-222222222222"),
  name: "Kiln",
  passages: PASSAGES,
  sharing: { kind: "private" },
  today: "2026-11-27",
};

type QuickAddInputs = ComponentProps<typeof QuickAdd>;
type QuickAddOffer = Awaited<ReturnType<QuickAddInputs["loadAction"]>>;
type QuickAddResult = Awaited<ReturnType<QuickAddInputs["saveAction"]>>;

const UNDOABLE = {
  kind: "saved",
  historyRequest: {
    goalId: FOX_GOAL.id,
    passageId: TASKS_ID,
    change: { kind: "undo", version: 3 },
  },
} as const;

const OFFERED: readonly QuickAddGoal[] = [
  OTHER_GOAL,
  {
    id: FOX_GOAL.id,
    name: FOX_GOAL.name,
    sharing: FOX_GOAL.sharing,
    passages: PASSAGES,
    today: "2026-11-28",
  },
];

function quickAddHeader({
  loadAction = async (): Promise<QuickAddOffer> => ({
    kind: "saved",
    goals: OFFERED,
  }),
  saveAction = (): never => {
    throw new Error("Give this test a saveAction");
  },
}: Partial<QuickAddInputs>): JSX.Element {
  const add = <QuickAdd loadAction={loadAction} saveAction={saveAction} />;
  return <PageHeader panel={<SitePanel links={<SiteLinks signedIn={true} quickAdd={add} />} />} />;
}

async function openQuickAdd(inputs: Partial<QuickAddInputs> = {}): Promise<void> {
  await renderInSite(quickAddHeader(inputs));
  await quickAdd.open();
}

export type { QuickAddInputs, QuickAddResult };
export {
  FRIDAY,
  HABITS_ID,
  OTHER_GOAL,
  openQuickAdd,
  quickAddHeader,
  SATURDAY,
  TASKS_ID,
  UNDOABLE,
};
