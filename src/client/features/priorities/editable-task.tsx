"use client";

import { type JSX, useState } from "react";
import { TaskDialog } from "@/client/features/passages/task-dialog.tsx";
import { TaskTitle } from "@/client/features/passages/task-row-parts.tsx";
import {
  runIn,
  usePassageChangeAction,
} from "@/client/features/passages/use-passage-changes.ts";
import type { OneOffTask } from "@/domain/features/inbox/inbox-task.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

const NO_CONTENTS: readonly Task[] = [];

function EditableTask({
  task,
  variant,
}: {
  readonly task: OneOffTask;
  readonly variant: "item" | "title";
}): JSX.Element {
  const { grimoire, passage } = task;
  const { run, busy } = usePassageChangeAction();
  const [opener, setOpener] = useState<HTMLElement | undefined>();
  return (
    <>
      <TaskTitle
        task={task}
        passage={passage}
        busy={busy}
        variant={variant}
        onEdit={setOpener}
      />
      {opener !== undefined && (
        <TaskDialog
          task={task}
          passage={passage}
          passageHref={grimoirePath(grimoire.id, passage.id)}
          contents={NO_CONTENTS}
          onSave={runIn(grimoire.id, run)}
          finalFocus={(): false => {
            opener.focus();
            return false;
          }}
          onClosed={(): void => {
            setOpener(undefined);
          }}
        />
      )}
    </>
  );
}

export { EditableTask };
