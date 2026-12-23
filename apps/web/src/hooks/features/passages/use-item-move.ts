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

interface ItemMove {
  readonly show: (item: Task, opener: HTMLElement | null) => void;
  readonly dialog: ItemMoveDialogProps;
}

function useItemMove({
  questId,
  list,
  quests,
  changes: { busy, runOn },
  fallback,
}: {
  readonly questId: GrimoireId;
  readonly list: Passage;
  readonly quests: readonly MoveGrimoire[];
  readonly changes: PassageChanges;
  readonly fallback: { readonly current: HTMLElement | null };
}): ItemMove {
  const [item, setItem] = useState<Task | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const {
    questId: destinationGrimoire,
    quest,
    scroll,
    chooseGrimoire,
    passageField,
  } = usePassageDestination<Passage, MoveGrimoire>(quests, questId, list.id);
  const destination = useMemo((): MovePassage | undefined => {
    if (quest?.active === true && scroll !== undefined) {
      return { quest, list: scroll };
    }
    return undefined;
  }, [quest, scroll]);
  const openerRef = useRef<HTMLElement | null>(null);
  const show = useCallback(
    (subject: Task, opener: HTMLElement | null): void => {
      openerRef.current = opener;
      setProblem(undefined);
      chooseGrimoire();
      setItem(subject);
      setOpen(true);
    },
    [chooseGrimoire],
  );
  const move = useCallback(
    async (subject: Task, target: MovePassage): Promise<void> => {
      setProblem(undefined);
      if (
        await runOn(
          list,
          {
            kind: "move",
            id: subject.id,
            destination: target.list.id,
            destinationGrimoire: target.quest.id,
          },
          { formProblem: setProblem },
        )
      ) {
        setOpen(false);
      }
    },
    [list, runOn],
  );
  const submit = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      if (!busy && item !== undefined && destination !== undefined) {
        reportAsyncEventFailure(move(item, destination));
      }
    },
    [busy, destination, item, move],
  );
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
      item,
      open,
      setOpen,
      busy,
      closed,
      submit,
      problem,
      quests,
      questId,
      destination,
      destinationGrimoire,
      chooseGrimoire,
      passageField,
    },
  };
}

interface ItemMoveDialogProps {
  readonly item: Task | undefined;
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  readonly busy: boolean;
  readonly closed: () => boolean;
  readonly submit: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly problem: string | undefined;
  readonly quests: readonly MoveGrimoire[];
  readonly questId: GrimoireId;
  readonly destination: MovePassage | undefined;
  readonly destinationGrimoire: string;
  readonly chooseGrimoire: (value: string) => void;
  readonly passageField: Pick<
    ComponentProps<typeof SelectField>,
    "value" | "onValueChange" | "options"
  >;
}

export type { ItemMove, ItemMoveDialogProps };
export { useItemMove };
