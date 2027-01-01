"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type JSX, type MouseEvent, useRef, useState } from "react";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { SavedPassageChange, Task } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { announceSaved } from "@/web/features/passages/arrival-note.ts";
import { goalLabels } from "@/web/features/passages/goal-labels.ts";
import { itemWords } from "@/web/features/passages/item-words.ts";
import { TaskMoveDialog } from "@/web/features/passages/move-task-dialog.tsx";
import { otherTaskList } from "@/web/features/passages/other-task-list.ts";
import { TaskDialog } from "@/web/features/passages/task-dialog.tsx";
import type { PassageChanges } from "@/web/features/passages/use-passage-changes.ts";

interface ItemActionProps {
  readonly item: Task;
  readonly passage: Passage;
  readonly changes: PassageChanges;
}

function ItemActions({
  goalId,
  item,
  passage,
  moveGoals,
  changes,
}: ItemActionProps & {
  readonly goalId: GoalId;
  readonly moveGoals: readonly MoveGoal[];
}): JSX.Element {
  const t = useTranslations();
  const router = useRouter();
  const openerRef = useRef<HTMLElement>(null);
  const [dialog, setDialog] = useState<"edit" | "move" | undefined>();
  const words = itemWords(passage.type);
  const goal = moveGoals.find(({ id }) => id === goalId);
  const other = otherTaskList(moveGoals, goalId, passage);
  function openEdit({ currentTarget }: MouseEvent<HTMLButtonElement>): void {
    openerRef.current = currentTarget;
    setDialog("edit");
  }
  function openMove({ currentTarget }: MouseEvent<HTMLButtonElement>): void {
    openerRef.current = currentTarget;
    setDialog("move");
  }
  const closing = {
    finalFocus: (): false => {
      openerRef.current?.focus();
      return false;
    },
    onClosed: (): void => {
      setDialog(undefined);
    },
  };
  function remove(): void {
    const collection = goalPath(goalId, passage.id);
    reportAsyncEventFailure(
      changes.runOn(
        passage.id,
        { kind: "remove", id: item.id },
        {
          onSaved: (saved: SavedPassageChange): void => {
            announceSaved(collection, t(`${words}.taskRemoved`), saved);
            router.replace(collection);
          },
        },
      ),
    );
  }
  function openMoved({ id }: MoveGoal): void {
    const moved = goalPath(id, item.id);
    announceSaved(moved, t("partMove.moved", { goal: goal?.name ?? "" }));
    router.replace(moved);
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" icon="pencil" disabled={changes.busy} onClick={openEdit}>
        {t(`${words}.editTask`)}
      </Button>
      <Button variant="secondary" icon="move-task" disabled={changes.busy} onClick={openMove}>
        {t("partMove.open")}
      </Button>
      <Button
        variant="secondary"
        tone="danger"
        icon="trash"
        disabled={changes.busy}
        onClick={remove}
      >
        {t(`${words}.removeTask`)}
      </Button>
      {dialog === "edit" && (
        <TaskDialog
          {...closing}
          task={item}
          passage={passage}
          other={other && { passage: other }}
          contents={[item]}
          labels={goalLabels(moveGoals, goalId)}
          onSave={changes.runOn}
        />
      )}
      {dialog === "move" && (
        <TaskMoveDialog
          {...closing}
          task={item}
          passage={passage}
          goals={moveGoals}
          goalId={goalId}
          changes={changes}
          onMoved={openMoved}
        />
      )}
    </div>
  );
}

export type { ItemActionProps };
export { ItemActions };
