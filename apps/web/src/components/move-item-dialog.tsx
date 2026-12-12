"use client";

import {
  type JSX,
  type SubmitEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/async-event.ts";
import type { DateDialogs } from "@/components/date-dialogs.tsx";
import { FormDialog } from "@/components/form-dialog.tsx";
import type { ListChanges } from "@/components/list-changes.ts";
import {
  questOption,
  useScrollDestination,
} from "@/components/scroll-destination.ts";
import { Button } from "@/components/ui/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/ui/dialog-actions.tsx";
import { SelectField } from "@/components/ui/field.tsx";
import { FieldHint } from "@/components/ui/field-hint.tsx";
import { Alert } from "@/components/ui/form-message.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import type { QuestId } from "@/ids.ts";
import type { ListItem } from "@/lists/list-item-store.ts";
import type { MoveList, MoveQuest } from "@/lists/list-move-choices.ts";
import type { List } from "@/lists/list-store.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";

interface ItemMove {
  readonly show: (item: ListItem, opener: HTMLElement | null) => void;
  readonly dialog: JSX.Element | undefined;
}

function taskHint(
  item: ListItem,
  destination: MoveList,
  current: QuestId,
): string {
  const { list, quest } = destination;
  if (list.type !== "task") {
    if (item.taskNumber !== null) {
      return LISTS_COPY.leavesTasks(
        list.name,
        item.recurring || item.checkedOff,
      );
    }
    return "";
  }
  if (item.taskNumber === null) {
    return LISTS_COPY.becomesTask(quest.name, quest.nextTaskNumber);
  }
  if (quest.id === current) {
    return LISTS_COPY.sameTaskNumber(quest.name, item.taskNumber);
  }
  return LISTS_COPY.newTaskNumber(quest.name, quest.nextTaskNumber);
}

function useItemMove({
  questId,
  list,
  quests,
  changes: { busy, runOn },
  toDate,
  fallback,
}: {
  readonly questId: QuestId;
  readonly list: List;
  readonly quests: readonly MoveQuest[];
  readonly changes: ListChanges;
  readonly toDate: DateDialogs["move"];
  readonly fallback: { readonly current: HTMLElement | null };
}): ItemMove {
  const [item, setItem] = useState<ListItem>();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const {
    questId: destinationQuest,
    quest,
    scroll,
    chooseQuest,
    scrollField,
  } = useScrollDestination<List, MoveQuest>(quests, questId, list.id);
  const destination = useMemo((): MoveList | undefined => {
    if (quest?.active === true && scroll !== undefined) {
      return { quest, list: scroll };
    }
    return undefined;
  }, [quest, scroll]);
  const openerRef = useRef<HTMLElement | null>(null);
  const dayRef = useRef<MoveList | undefined>(undefined);
  const show = useCallback(
    (subject: ListItem, opener: HTMLElement | null): void => {
      openerRef.current = opener;
      setProblem(undefined);
      chooseQuest();
      setItem(subject);
      setOpen(true);
    },
    [chooseQuest],
  );
  const move = useCallback(
    async (subject: ListItem, target: MoveList): Promise<void> => {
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
            destinationQuest: target.quest.id,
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
    const copy = LISTS_COPY.move(list.type);
    let hint = "";
    let { options } = scrollField;
    if (destination === undefined) {
      options = [{ value: "", label: LISTS_COPY.noMoveLists }];
    } else {
      hint = taskHint(item, destination, questId);
    }
    dialog = (
      <FormDialog
        title={copy.title}
        description={copy.description}
        closeLabel={LISTS_COPY.close}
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
            label={LISTS_COPY.fields.quest}
            name="quest"
            value={destinationQuest}
            onValueChange={chooseQuest}
            disabled={busy}
            options={quests.map((each) => {
              let { name } = each;
              if (each.id === questId) {
                name = LISTS_COPY.thisQuest(name);
              }
              return questOption({ ...each, name }, !each.active);
            })}
          />
          <SelectField
            label={LISTS_COPY.fields.list}
            name="list"
            {...scrollField}
            disabled={busy || destination === undefined}
            options={options}
          />
          {hint !== "" && <FieldHint aria-live="polite">{hint}</FieldHint>}
          {problem !== undefined && <Alert>{problem}</Alert>}
          <DialogActions>
            <DialogCancel disabled={busy}>{LISTS_COPY.cancel}</DialogCancel>
            <Button
              type="submit"
              aria-busy={busy}
              disabled={busy || destination === undefined}
            >
              <Icon name="move-item" />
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
