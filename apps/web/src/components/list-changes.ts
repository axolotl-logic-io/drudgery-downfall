"use client";

import { useCallback, useOptimistic } from "react";
import { changeListItemAction } from "@/actions/scrolls/list-item-actions.ts";
import {
  incrementTallyAction,
  setTallyDayAction,
} from "@/actions/tallies/tally-actions.ts";
import type { EditorOptions } from "@/components/ui/editable-list-contract.ts";
import { useNotification } from "@/components/ui/use-notification.ts";
import {
  type Feedback,
  type Outcome,
  useQuestAction,
  useQuestActionNotification,
} from "@/components/use-quest-action.ts";
import type { QuestId } from "@/ids.ts";
import { type ListType, listItemLimit, listItemText } from "@/lists/list.ts";
import type {
  ListChangeRequest,
  ListItemChange,
  ListItemId,
} from "@/lists/list-item.ts";
import type { ListItem } from "@/lists/list-item-store.ts";
import type { List } from "@/lists/list-store.ts";
import type { QuestActionResult } from "@/shared/contracts/quest-action.ts";
import {
  type Tally,
  type TallyChange,
  type TallyChanges,
  type TallyQuest,
  withTallyChange,
} from "@/tallies/tally.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";
import { TALLIES_COPY } from "@/ui/copy/tallies.ts";

// The list a change is in.
type ListOf = Pick<List, "id" | "type">;

// What a change shows the moment it runs: its change to the page, and the
// status that says what it saved.
interface ChangeShown {
  readonly show?: () => void;
  readonly status?: string | undefined;
  // The submitting form shows its own pending status and refusal.
  readonly formProblem?: (problem: string) => void;
}

// Changes to the quest's list items, with feedback and the available Undo
// or Redo action.
interface ListChanges {
  // Runs a change, showing shown's change to the page and its status at
  // once: shown's status, or the change's own.
  readonly runOn: (
    list: ListOf,
    change: ListItemChange,
    shown?: ChangeShown,
  ) => Promise<boolean>;
  readonly busy: boolean;
}

interface ListChangeAction extends Omit<ListChanges, "runOn"> {
  readonly run: (
    request: ListChangeRequest,
    outcome?: Outcome,
  ) => Promise<boolean>;
}

type SavedListChange = Extract<
  Awaited<ReturnType<typeof changeListItemAction>>,
  { readonly kind: "saved" }
>;

function useListChangeAction(): ListChangeAction {
  const show = useNotification();
  const { run: save, busy } = useQuestAction(changeListItemAction);
  const run = useCallback(
    function runWithNotification(
      request: ListChangeRequest,
      outcome?: Outcome,
    ): Promise<boolean> {
      return save(request, {
        ...outcome,
        report: ({
          status,
          problem,
          saved,
        }: Feedback<SavedListChange>): void => {
          const history = saved?.historyRequest;
          if (history === undefined) {
            show(problem ?? status, { error: problem !== undefined });
            return;
          }
          const { kind } = history.change;
          let savedStatus: string = LISTS_COPY.undoneChange;
          if (kind === "redo") {
            savedStatus = LISTS_COPY.redoneChange;
          }
          show(status ?? LISTS_COPY.savedChange, {
            action: {
              label: LISTS_COPY[kind],
              run: (): Promise<boolean> =>
                runWithNotification(history, { savedStatus }),
            },
          });
        },
      });
    },
    [save, show],
  );
  return { run, busy };
}

function useListChanges(questId: QuestId): ListChanges {
  const { run, ...feedback } = useListChangeAction();
  const runOn = useCallback(
    (
      list: ListOf,
      change: ListItemChange,
      {
        show,
        status = LISTS_COPY.changed(change, list.type),
        formProblem,
      }: ChangeShown = {},
    ): Promise<boolean> =>
      run(
        { questId, listId: list.id, change },
        { savedStatus: status, formProblem, show },
      ),
    [questId, run],
  );
  return { ...feedback, runOn };
}

// A tally list's counter card for a list item, with its quest's today and
// the changes it runs.
interface TallyOf {
  readonly tally: Tally;
  readonly today: TallyQuest["today"];
  readonly changes: TallyChanges;
  readonly busy: boolean;
}

// A tally's change, shown on its card before the server saves it.
interface ShownChange {
  readonly id: ListItemId;
  readonly change: TallyChange;
}

function withChange(
  tallies: TallyQuest | undefined,
  { id, change }: ShownChange,
): TallyQuest | undefined {
  if (tallies === undefined) {
    return;
  }
  return withTallyChange(tallies, id, change);
}

function useTallyCards(
  questId: QuestId,
  tallies: TallyQuest | undefined,
  listBusy: boolean,
): (item: ListItem) => TallyOf | undefined {
  const report = useQuestActionNotification();
  const { start, busy } = useQuestAction(
    ({ id, change }: ShownChange): Promise<QuestActionResult> => {
      if (change.kind === "increment") {
        return incrementTallyAction({ questId, id, amount: change.amount });
      }
      return setTallyDayAction({
        questId,
        id,
        date: change.date,
        total: change.total,
      });
    },
  );
  const [shown, showChange] = useOptimistic(tallies, withChange);
  return function cardOf(item: ListItem): TallyOf | undefined {
    const tally = shown?.tallies.find((each) => each.id === item.id);
    if (shown === undefined || tally === undefined) {
      return;
    }
    const { today } = shown;
    function run(change: TallyChange, refused: () => void): void {
      report({});
      const request = { id: item.id, change };
      start(request, {
        savedStatus: TALLIES_COPY.saved,
        show: (): void => {
          showChange(request);
        },
        refused,
        report,
      });
    }
    return {
      tally,
      today,
      busy: busy || listBusy,
      changes: {
        increment: (amount: string, refused: () => void): void => {
          run({ kind: "increment", amount }, refused);
        },
        setToday: (total: string, refused: () => void): void => {
          run({ kind: "set", date: today, total }, refused);
        },
      },
    };
  };
}

function editorFor(type: ListType): EditorOptions {
  return {
    label: LISTS_COPY.editListItem(type),
    save: LISTS_COPY.saveEdit,
    maxLength: listItemLimit(type),
    multiline: type === "quick-note",
    validate: (value: string): ReturnType<EditorOptions["validate"]> => {
      const text = listItemText(type).safeParse(value).data;
      if (text === undefined) {
        return { problem: LISTS_COPY.changeProblems["invalid-text"] };
      }
      return { text };
    },
  };
}

export type { ListChangeAction, ListChanges, TallyOf };
export { editorFor, useListChangeAction, useListChanges, useTallyCards };
