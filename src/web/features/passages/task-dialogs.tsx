"use client";

import type { ComponentProps, JSX, RefObject } from "react";
import { goalLabels } from "@/web/features/passages/goal-labels.ts";
import { TaskMoveDialog } from "@/web/features/passages/move-task-dialog.tsx";
import { otherTaskList } from "@/web/features/passages/other-task-list.ts";
import type { PassageData, PassageDialog } from "@/web/features/passages/passage-view.ts";
import { returnFocus } from "@/web/features/passages/return-focus.ts";
import { SplitDialog } from "@/web/features/passages/split-dialog.tsx";
import { TaskDialog } from "@/web/features/passages/task-dialog.tsx";
import type { Refuse } from "@/web/features/passages/task-draft.ts";
import type { PassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";

function TaskDialogs({
  dialog,
  passage,
  passageHref,
  contents,
  goalId,
  moveGoals,
  changes,
  onSave,
  fallback,
  onClosed,
  hasLabelField = true,
}: Omit<PassageData, "tallies"> & {
  readonly dialog: PassageDialog;
  readonly passageHref?: ComponentProps<typeof TaskDialog>["passageHref"];
  readonly changes: PassageChanges;
  readonly onSave: TaskRuns["run"];
  readonly fallback: RefObject<HTMLElement | null>;
  readonly onClosed: () => void;
  readonly hasLabelField?: boolean;
}): JSX.Element {
  const closing = {
    finalFocus: (): false => {
      returnFocus(dialog.opener, fallback);
      return false;
    },
    onClosed,
  };
  if (dialog.kind === "split") {
    const { id, text } = dialog.task;
    return (
      <SplitDialog
        {...closing}
        kind={passage.type}
        text={text}
        onSplit={(texts: readonly string[], refuse: Refuse): Promise<boolean> =>
          onSave({ kind: "split", id, texts: [...texts] }, refuse)
        }
      />
    );
  }
  if (dialog.kind === "move") {
    return (
      <TaskMoveDialog
        {...closing}
        task={dialog.task}
        passage={passage}
        goals={moveGoals}
        goalId={goalId}
        changes={changes}
      />
    );
  }
  // A list's own Add button adds to that list. Only a saved task can change its kind here.
  const other = dialog.kind === "add" ? undefined : otherTaskList(moveGoals, goalId, passage);
  return (
    <TaskDialog
      {...closing}
      other={other && { passage: other }}
      task={dialog.task}
      passage={passage}
      passageHref={passageHref}
      contents={contents}
      labels={hasLabelField ? goalLabels(moveGoals, goalId) : undefined}
      label={dialog.kind === "add" ? dialog.label : undefined}
      onSave={changes.runOn}
    />
  );
}

export { TaskDialogs };
