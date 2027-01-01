import { fn, screen, within } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { type PlayContext, playOpen } from "#storybook/shared/play-open.ts";
import { GOALS } from "#storybook/shared/quick-add.ts";
import { quickAddCollectionName } from "#tests/shared/parts/quick-add/names.ts";
import { t } from "#tests/shared/site-text.ts";
import type { QuickAddGoals } from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";

const TEXT = "Renew library card";
const FIELD_GUIDE = /^Botanical Field Guide/u;

const open = playOpen("dialog");

function saveQuickAdd(): Promise<ActionResult> {
  return Promise.resolve({ kind: "saved" });
}

function refuseQuickAdd(): Promise<ActionResult> {
  return Promise.resolve({
    kind: "problem",
    text: t("quickAdd.collectionUnavailable"),
  });
}

function offer(goals: QuickAddGoals["goals"]): Promise<ActionResult<QuickAddGoals>> {
  return Promise.resolve({ kind: "saved", goals });
}

async function press({ userEvent }: PlayContext, name: string): Promise<void> {
  const dialog = within(screen.getByRole("dialog"));
  await userEvent.click(await dialog.findByRole("button", { name }));
}

async function choose({ userEvent }: PlayContext, name: RegExp | string): Promise<void> {
  await userEvent.click(await screen.findByRole("radio", { name }));
}

async function toGoals(context: PlayContext): Promise<void> {
  await open(context);
  await context.userEvent.type(
    await screen.findByRole("textbox", { name: t("quickAdd.text") }),
    TEXT,
  );
  await press(context, t("quickAdd.toGoal"));
}

async function toCollections(context: PlayContext): Promise<void> {
  await toGoals(context);
  await press(context, t("quickAdd.toCollection"));
}

const meta = preview.meta({
  title: "components/features/quick-add/quick-add",
  component: QuickAdd,
  args: {
    loadAction: fn(() => offer(GOALS)),
    saveAction: fn(saveQuickAdd),
  },
  play: open,
});

export const TextStep = meta.story({});

export const GoalStep = meta.story({ play: toGoals });

export const CollectionStep = meta.story({ play: toCollections });

export const Habit = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await toCollections(context);
    await choose(context, quickAddCollectionName("habit"));
    await choose(context, t("schedule.per.weekly"));
  },
});

export const Tally = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await toGoals(context);
    await choose(context, FIELD_GUIDE);
    await press(context, t("quickAdd.toCollection"));
    await choose(context, quickAddCollectionName("tally"));
  },
});

export const Saved = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await toCollections(context);
    await press(context, t("quickAdd.save"));
    await screen.findByText(
      t("quickAdd.saved", { collection: t("passages.kinds.task"), goal: "Life" }),
    );
  },
});

export const Refused = meta.story({
  args: { saveAction: fn(refuseQuickAdd) },
  play: async (context: PlayContext): Promise<void> => {
    await toCollections(context);
    await press(context, t("quickAdd.save"));
    await screen.findByRole("alert");
  },
});

export const NoGoals = meta.story({
  args: {
    loadAction: fn(() => offer([])),
  },
});
