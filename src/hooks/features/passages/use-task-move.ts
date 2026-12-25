"use client";

import {
  type ComponentProps,
  type SubmitEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import type { SelectField } from "@/components/base/field.tsx";
import type {
  MoveGrimoire,
  MovePassage,
} from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { usePassageDestination } from "@/hooks/features/passages/use-passage-destination.ts";

interface TaskMove {
  readonly show: (task: Task, opener: HTMLElement | null) => void;
  readonly dialog: TaskMoveDialogProps;
}

function useTaskMove({
  grimoireId,
  passage,
  grimoires,
  changes: { busy, runOn },
  fallback,
}: {
  readonly grimoireId: GrimoireId;
  readonly passage: Passage;
  readonly grimoires: readonly MoveGrimoire[];
  readonly changes: PassageChanges;
  readonly fallback: { readonly current: HTMLElement | null };
}): TaskMove {
  const [task, setTask] = useState<Task | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const {
    grimoireId: destinationGrimoire,
    grimoire,
    passage: chosen,
    chooseGrimoire,
    passageField,
  } = usePassageDestination<Passage, MoveGrimoire>(
    grimoires,
    grimoireId,
    passage.id,
  );
  const destination = useMemo((): MovePassage | undefined => {
    if (grimoire?.active === true && chosen !== undefined) {
      return { grimoire, passage: chosen };
    }
    return undefined;
  }, [grimoire, chosen]);
  const openerRef = useRef<HTMLElement | null>(null);
  const show = useCallback(
    (subject: Task, opener: HTMLElement | null): void => {
      openerRef.current = opener;
      setProblem(undefined);
      chooseGrimoire();
      setTask(subject);
      setOpen(true);
    },
    [chooseGrimoire],
  );
  async function move(subject: Task, target: MovePassage): Promise<void> {
    setProblem(undefined);
    if (
      await runOn(
        passage.id,
        {
          kind: "move",
          id: subject.id,
          destination: target.passage.id,
          destinationGrimoire: target.grimoire.id,
        },
        { formProblem: setProblem },
      )
    ) {
      setOpen(false);
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!busy && task !== undefined && destination !== undefined) {
      reportAsyncEventFailure(move(task, destination));
    }
  }
  const closed = useCallback((): false => {
    const opener = openerRef.current;
    if (opener?.isConnected === true) {
      opener.focus();
    } else {
      fallback.current?.focus();
    }
    return false;
  }, [fallback]);
  return {
    show,
    dialog: {
      kind: passage.type,
      task,
      open,
      onOpenChange: setOpen,
      busy,
      finalFocus: closed,
      onSubmit: submit,
      problem,
      grimoires,
      grimoireId,
      destination,
      destinationGrimoire,
      onChooseGrimoire: chooseGrimoire,
      passageField,
    },
  };
}

interface TaskMoveDialogProps {
  // The kind of the passage that the task leaves.
  readonly kind: Passage["type"];
  readonly task: Task | undefined;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly busy: boolean;
  readonly finalFocus: () => boolean;
  readonly onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly problem: string | undefined;
  readonly grimoires: readonly MoveGrimoire[];
  readonly grimoireId: GrimoireId;
  readonly destination: MovePassage | undefined;
  readonly destinationGrimoire: string;
  readonly onChooseGrimoire: (value: string) => void;
  readonly passageField: Pick<
    ComponentProps<typeof SelectField>,
    "value" | "onValueChange" | "options"
  >;
}

export type { TaskMove, TaskMoveDialogProps };
export { useTaskMove };
