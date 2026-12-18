"use client";

import {
  type JSX,
  type SubmitEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import type { DateDialogs } from "@/client/features/passages/date-dialogs.tsx";
import type { PassageChanges } from "@/client/features/passages/passage-changes.ts";
import {
  grimoireOption,
  usePassageDestination,
} from "@/client/features/passages/passage-destination.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { FormDialog } from "@/client/shared/form-dialog.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/client/shared/ui/dialog-actions.tsx";
import { SelectField } from "@/client/shared/ui/field.tsx";
import type {
  MoveGrimoire,
  MovePassage,
} from "@/shared/contracts/passages/move-choices.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { FieldHint } from "@/shared/presentation/ui/field-hint.tsx";
import { Alert } from "@/shared/presentation/ui/form-message.tsx";

interface ItemMove {
  readonly show: (item: Spell, opener: HTMLElement | null) => void;
  readonly dialog: JSX.Element | undefined;
}

function taskHint(
  item: Spell,
  destination: MovePassage,
  current: GrimoireId,
): string {
  const { list, quest } = destination;
  if (list.type !== "task") {
    if (item.taskNumber !== null) {
      return PASSAGES_COPY.leavesTasks(
        list.name,
        item.recurring || item.checkedOff,
      );
    }
    return "";
  }
  if (item.taskNumber === null) {
    return PASSAGES_COPY.becomesTask(quest.name, quest.nextTaskNumber);
  }
  if (quest.id === current) {
    return PASSAGES_COPY.sameTaskNumber(quest.name, item.taskNumber);
  }
  return PASSAGES_COPY.newTaskNumber(quest.name, quest.nextTaskNumber);
}

function useItemMove({
  questId,
  list,
  quests,
  changes: { busy, runOn },
  toDate,
  fallback,
}: {
  readonly questId: GrimoireId;
  readonly list: Passage;
  readonly quests: readonly MoveGrimoire[];
  readonly changes: PassageChanges;
  readonly toDate: DateDialogs["move"];
  readonly fallback: { readonly current: HTMLElement | null };
}): ItemMove {
  const [item, setItem] = useState<Spell | undefined>(undefined);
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
  const dayRef = useRef<MovePassage | undefined>(undefined);
  const show = useCallback(
    (subject: Spell, opener: HTMLElement | null): void => {
      openerRef.current = opener;
      setProblem(undefined);
      chooseGrimoire();
      setItem(subject);
      setOpen(true);
    },
    [chooseGrimoire],
  );
  const move = useCallback(
    async (subject: Spell, target: MovePassage): Promise<void> => {
      // A list item becoming a date needs its day first. A date moved
      // from another Dates list keeps its own day, so it moves at once.
      if (target.list.type === "date" && list.type !== "date") {
        dayRef.current = target;
        setOpen(false);
        return;
      }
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
  const closed = useCallback(
    (event: Event): void => {
      event.preventDefault();
      const day = dayRef.current;
      dayRef.current = undefined;
      const opener = openerRef.current;
      if (day !== undefined && item !== undefined) {
        toDate(item, day, opener, fallback.current);
        return;
      }
      if (opener?.isConnected === true) {
        opener.focus();
      } else {
        fallback.current?.focus();
      }
    },
    [fallback, item, toDate],
  );
  let dialog: JSX.Element | undefined;
  if (item !== undefined) {
    const copy = PASSAGES_COPY.move(list.type);
    let hint = "";
    let { options } = passageField;
    if (destination === undefined) {
      options = [{ value: "", label: PASSAGES_COPY.noMovePassages }];
    } else {
      hint = taskHint(item, destination, questId);
    }
    dialog = (
      <FormDialog
        title={copy.title}
        description={copy.description}
        closeLabel={PASSAGES_COPY.close}
        closeDisabled={busy}
        trigger={null}
        open={open}
        onOpenChange={setOpen}
        onCloseAutoFocus={closed}
      >
        <figure className="flex min-w-0 flex-col gap-1.5">
          <figcaption className="font-(family-name:--label-font) text-(color:--label-ink) label-caps label-case font-semibold text-sm tracking-(--label-tracking)">
            {copy.original}
          </figcaption>
          <blockquote className="wrap-anywhere border-(color:--rubric) whitespace-pre-wrap border-s-3 py-1 ps-3">
            {item.text}
          </blockquote>
        </figure>
        <form className="flex flex-col gap-3" onSubmit={submit}>
          <SelectField
            label={PASSAGES_COPY.fields.quest}
            name="quest"
            value={destinationGrimoire}
            onValueChange={chooseGrimoire}
            disabled={busy}
            options={quests.map((each) => {
              let { name } = each;
              if (each.id === questId) {
                name = PASSAGES_COPY.thisGrimoire(name);
              }
              return grimoireOption({ ...each, name }, !each.active);
            })}
          />
          <SelectField
            label={PASSAGES_COPY.fields.list}
            name="list"
            {...passageField}
            disabled={busy || destination === undefined}
            options={options}
          />
          {hint !== "" && <FieldHint aria-live="polite">{hint}</FieldHint>}
          {problem !== undefined && <Alert>{problem}</Alert>}
          <DialogActions>
            <DialogCancel disabled={busy}>{PASSAGES_COPY.cancel}</DialogCancel>
            <Button
              type="submit"
              busy={busy}
              disabled={busy || destination === undefined}
              icon="move-item"
            >
              {copy.title}
            </Button>
          </DialogActions>
        </form>
      </FormDialog>
    );
  }
  return { show, dialog };
}

export type { ItemMove };
export { useItemMove };
