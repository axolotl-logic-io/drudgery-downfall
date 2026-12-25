import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn, screen } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  MOVE_GRIMOIRES,
  OPEN_TASK,
  TASKS,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import { TaskMoveDialog } from "@/components/features/passages/move-task-dialog.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";

const PROBLEM: string = PASSAGES_COPY.changeProblems.missing;

const refuse = fn(
  (...[, , outcome]: Parameters<PassageChanges["runOn"]>): Promise<boolean> => {
    outcome?.formProblem?.(PROBLEM);
    return Promise.resolve(false);
  },
);

const meta = preview.meta({
  component: TaskMoveDialog,
  args: {
    task: OPEN_TASK,
    passage: TASKS,
    grimoires: MOVE_GRIMOIRES,
    grimoireId: THESIS_ID,
    changes: { busy: false, runOn: fn(() => Promise.resolve(true)) },
    finalFocus: fn((): boolean => true),
    onClosed: fn(),
  },
});

export const Move = meta.story({});

// No grimoire has another passage to move the task to.
export const NoDestination = meta.story({
  args: {
    grimoires: MOVE_GRIMOIRES.map((grimoire) => ({
      ...grimoire,
      passages: grimoire.passages.filter(({ id }) => id === TASKS.id),
    })),
  },
});

export const MoveProblem = meta.story({
  args: { changes: { busy: false, runOn: refuse } },
  play: async ({
    userEvent,
  }: Pick<StoryContext, "userEvent">): Promise<void> => {
    await userEvent.click(
      await screen.findByRole("button", {
        name: PASSAGES_COPY.move.title,
      }),
    );
    await expect(await screen.findByRole("alert")).toHaveTextContent(PROBLEM);
  },
});
