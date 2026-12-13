"use client";

import {
  type JSX,
  type SyntheticEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import { chosenCalendarDay } from "@/components/date-calendar-focus.ts";
import { dayWords } from "@/components/date-words.ts";
import type { DateDraft } from "@/components/dated.ts";
import { FormDialog } from "@/components/form-dialog.tsx";
import { ImprintComposer } from "@/components/imprint-composer.tsx";
import type { ImprintDraft, Refuse } from "@/components/imprint-draft.ts";
import { editorFor, type ListChanges } from "@/components/list-changes.ts";
import { sameText } from "@/lists/list.ts";
import type { ListItemChange } from "@/lists/list-item.ts";
import type { ListItem } from "@/lists/list-item-store.ts";
import type { MoveList } from "@/lists/list-move-choices.ts";
import type { List } from "@/lists/list-store.ts";
import type { LocalDate } from "@/streaks/streaks.ts";
import { DATES_COPY } from "@/ui/copy/dates.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";

const COPY: typeof DATES_COPY.dialog = DATES_COPY.dialog;

// Capture the scroll and day when an operation opens. Only the draft
// changes while the dialog is open.
interface DateOperation {
  readonly list: List;
  readonly today: LocalDate;
  readonly draft: DateDraft;
  readonly title: string;
  readonly submit: string;
  readonly saving?: string;
  readonly fixedText?: true;
  readonly validate?: (text: string) => { readonly text: string };
  readonly change: (draft: DateDraft) => ListItemChange;
  readonly status?: (text: string, day: string) => string;
}
// A Prophecies passage's dialogs for adding or editing a prophecy or moving
// a scrit into the passage. A successful save closes the dialog.
// Adding or changing a prophecy names its day in the status and marks it as
// fresh. Closing gives focus back to the control that opened the dialog.
interface DateDialogs {
  // Opens Add prophecy with text.
  readonly add: (text: string, opener: HTMLElement | null) => void;
  // Opens Edit prophecy on one of the passage's prophecies.
  readonly change: (item: ListItem, opener: HTMLElement | null) => void;
  // Opens the dialog that moves a scrit into a Prophecies passage.
  readonly move: (
    item: ListItem,
    destination: MoveList,
    opener: HTMLElement | null,
    fallback: HTMLElement | null,
  ) => void;
  // The prophecy saved last, which the passage marks.
  readonly fresh: DateDraft | undefined;
  readonly dialog: JSX.Element | undefined;
}

// The dialog's forms are in other forms in React's tree, such as the add
// box's, so their submits stop here instead of reaching them.
function stopSubmit(event: SyntheticEvent): void {
  event.stopPropagation();
}

// The chosen day takes focus when the dialog opens.
function focusChosenDay(event: Event): void {
  const { target } = event;
  if (!(target instanceof HTMLElement)) {
    return;
  }
  const day = chosenCalendarDay(target);
  if (day !== undefined) {
    event.preventDefault();
    day.focus();
  }
}

function unchangedText(text: string): { readonly text: string } {
  return { text };
}

function useDateDialogs({
  list,
  contents,
  today,
  changes,
  onSaved,
}: {
  readonly list: List;
  // The list's items, which a new date mustn't repeat.
  readonly contents: readonly ListItem[];
  // The quest's today, or undefined when no date is shown.
  readonly today: LocalDate | undefined;
  readonly changes: Pick<ListChanges, "runOn">;
  // Called when a date is added or changed.
  readonly onSaved?: (draft: DateDraft) => void;
}): DateDialogs {
  const [opened, setOpened] = useState<DateOperation | undefined>();
  const [open, setOpen] = useState<boolean>(false);
  const [fresh, setFresh] = useState<DateDraft | undefined>();
  const openerRef = useRef<HTMLElement | null>(null);
  const fallbackRef = useRef<HTMLElement | null>(null);
  const { runOn } = changes;
  const show = useCallback(
    (
      operation: DateOperation,
      opener: HTMLElement | null,
      fallback: HTMLElement | null = null,
    ): void => {
      openerRef.current = opener;
      fallbackRef.current = fallback;
      setOpened(operation);
      setOpen(true);
    },
    [],
  );
  const add = useCallback(
    (text: string, opener: HTMLElement | null): void => {
      if (today !== undefined) {
        show(
          {
            list,
            today,
            draft: { text, day: today },
            title: COPY.addTitle(list.name),
            submit: COPY.add,
            saving: COPY.adding,
            change: (draft: DateDraft): ListItemChange => ({
              kind: "add",
              ...draft,
            }),
            status: DATES_COPY.added,
          },
          opener,
        );
      }
    },
    [list, show, today],
  );
  const change = useCallback(
    ({ id, text, day }: ListItem, opener: HTMLElement | null): void => {
      if (today !== undefined && day !== null) {
        show(
          {
            list,
            today,
            draft: { text, day },
            title: COPY.changeTitle,
            submit: COPY.save,
            saving: COPY.saving,
            change: (draft: DateDraft): ListItemChange => ({
              kind: "date",
              id,
              ...draft,
            }),
            status: DATES_COPY.changed,
          },
          opener,
        );
      }
    },
    [list, show, today],
  );
  const move = useCallback(
    (
      { id, text }: ListItem,
      destination: MoveList,
      opener: HTMLElement | null,
      fallback: HTMLElement | null,
    ): void => {
      if (today === undefined) {
        return;
      }
      const { today: destinationDay, id: destinationQuest } = destination.quest;
      show(
        {
          list,
          today: destinationDay,
          draft: { text, day: destinationDay },
          title: LISTS_COPY.chooseMoveDay(destination.list.name),
          submit: COPY.save,
          fixedText: true,
          validate: unchangedText,
          change: ({ day }: DateDraft): ListItemChange => ({
            kind: "move",
            id,
            destination: destination.list.id,
            destinationQuest,
            day,
          }),
        },
        opener,
        fallback,
      );
    },
    [list, show, today],
  );
  const save = useCallback(
    async ({ text, day }: ImprintDraft, refuse: Refuse): Promise<boolean> => {
      if (opened === undefined || day === undefined) {
        return false;
      }
      const draft = { text, day };
      const request = opened.change(draft);
      const dayInStatus = dayWords(day, opened.today).inStatus;
      if (request.kind !== "move") {
        const same = contents.find(
          (item) =>
            item.day === day &&
            sameText(item, text) &&
            (request.kind !== "date" || item.id !== request.id),
        );
        if (same !== undefined) {
          refuse(COPY.already(same.text, dayInStatus));
          return false;
        }
      }
      const saved = await runOn(opened.list, request, {
        status: opened.status?.(text, dayInStatus),
        formProblem: refuse,
      });
      if (!saved) {
        return false;
      }
      setOpen(false);
      if (request.kind !== "move") {
        setFresh(draft);
        onSaved?.(draft);
      }
      return true;
    },
    [contents, onSaved, opened, runOn],
  );
  const closed = useCallback((event: Event): void => {
    const opener = openerRef.current;
    if (opener?.isConnected === true) {
      event.preventDefault();
      opener.focus();
    } else if (fallbackRef.current !== null) {
      event.preventDefault();
      fallbackRef.current.focus();
    }
  }, []);
  let dialog: JSX.Element | undefined;
  if (opened !== undefined) {
    dialog = (
      <FormDialog
        title={opened.title}
        closeLabel={COPY.close}
        open={open}
        onOpenChange={setOpen}
        trigger={null}
        onOpenAutoFocus={focusChosenDay}
        onCloseAutoFocus={closed}
      >
        <div className="date-dialog" onSubmit={stopSubmit}>
          <ImprintComposer
            initial={opened.draft.text}
            field={{ label: COPY.text }}
            date={{
              destination: "date",
              today: opened.today,
              initialDay: opened.draft.day,
              fixedText: opened.fixedText,
            }}
            dialog={{
              cancelLabel: COPY.cancel,
              submitLabel: opened.submit,
              ...(opened.saving !== undefined && { pending: opened.saving }),
            }}
            save={save}
            validate={opened.validate ?? editorFor("date").validate}
          />
        </div>
      </FormDialog>
    );
  }
  return { add, change, move, fresh, dialog };
}

export type { DateDialogs };
export { useDateDialogs };
