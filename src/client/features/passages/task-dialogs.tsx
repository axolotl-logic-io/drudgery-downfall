"use client";

import type { ComponentProps, JSX, RefObject } from "react";
import { TaskMoveDialog } from "@/client/features/passages/move-task-dialog.tsx";
import type {
  PassageData,
  PassageDialog,
} from "@/client/features/passages/passage-view.ts";
import { returnFocus } from "@/client/features/passages/return-focus.ts";
import { SplitDialog } from "@/client/features/passages/split-dialog.tsx";
import { TaskDialog } from "@/client/features/passages/task-dialog.tsx";
import type { Refuse } from "@/client/features/passages/task-draft.ts";
import type { PassageChanges } from "@/client/features/passages/use-passage-changes.ts";
import type { TaskRuns } from "@/client/features/passages/use-task-runs.ts";

function TaskDialogs({
  dialog,
  passage,
  passageHref,
  contents,
  grimoireId,
  moveGrimoires,
  changes,
  onSave,
  fallback,
  onClosed,
}: Omit<PassageData, "tallies"> & {
  readonly dialog: PassageDialog;
  readonly passageHref?: ComponentProps<typeof TaskDialog>["passageHref"];
  readonly changes: PassageChanges;
  readonly onSave: TaskRuns["run"];
  readonly fallback: RefObject<HTMLElement | null>;
  readonly onClosed: () => void;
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
        grimoires={moveGrimoires}
        grimoireId={grimoireId}
        changes={changes}
      />
    );
  }
  return (
    <TaskDialog
      {...closing}
      task={dialog.task}
      passage={passage}
      passageHref={passageHref}
      contents={contents}
      onSave={changes.runOn}
    />
  );
}

export { TaskDialogs };
