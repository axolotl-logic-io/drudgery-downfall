"use client";

import { useCallback, useOptimistic } from "react";
import { changeSpellAction } from "@/actions/passages/spell-actions.ts";
import {
  incrementTallyAction,
  setTallyDayAction,
} from "@/actions/tallies/tally-actions.ts";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import {
  type Feedback,
  type Outcome,
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/client/shared/use-grimoire-action.ts";
import type { GrimoireActionResult } from "@/shared/contracts/grimoire-action.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import {
  type PassageKind,
  spellLimit,
  spellText,
} from "@/shared/domain/passages/passage.ts";
import type {
  PassageChangeRequest,
  SpellChange,
  SpellId,
} from "@/shared/domain/passages/spell.ts";
import {
  type Tally,
  type TallyChange,
  type TallyChanges,
  type TallyGrimoire,
  withTallyChange,
} from "@/shared/domain/tallies/tally.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { TALLIES_COPY } from "@/shared/presentation/copy/tallies.ts";
import type { EditorOptions } from "@/shared/presentation/ui/editable-list-contract.ts";

// The list a change is in.
type ListOf = Pick<Passage, "id" | "type">;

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
interface PassageChanges {
  // Runs a change, showing shown's change to the page and its status at
  // once: shown's status, or the change's own.
  readonly runOn: (
    list: ListOf,
    change: SpellChange,
    shown?: ChangeShown,
  ) => Promise<boolean>;
  readonly busy: boolean;
}

interface PassageChangeAction extends Omit<PassageChanges, "runOn"> {
  readonly run: (
    request: PassageChangeRequest,
    outcome?: Outcome,
  ) => Promise<boolean>;
}

type SavedPassageChange = Extract<
  Awaited<ReturnType<typeof changeSpellAction>>,
  { readonly kind: "saved" }
>;

function usePassageChangeAction(): PassageChangeAction {
  const show = useNotification();
  const { run: save, busy } = useGrimoireAction(changeSpellAction);
  const run = useCallback(
    function runWithNotification(
      request: PassageChangeRequest,
      outcome?: Outcome,
    ): Promise<boolean> {
      return save(request, {
        ...outcome,
        report: ({
          status,
          problem,
          saved,
        }: Feedback<SavedPassageChange>): void => {
          const history = saved?.historyRequest;
          if (history === undefined) {
            show(problem ?? status, { error: problem !== undefined });
            return;
          }
          const { kind } = history.change;
          let savedStatus: string = PASSAGES_COPY.undoneChange;
          if (kind === "redo") {
            savedStatus = PASSAGES_COPY.redoneChange;
          }
          show(status ?? PASSAGES_COPY.savedChange, {
            action: {
              label: PASSAGES_COPY[kind],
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

function usePassageChanges(questId: GrimoireId): PassageChanges {
  const { run, ...feedback } = usePassageChangeAction();
  const runOn = useCallback(
    (
      list: ListOf,
      change: SpellChange,
      {
        show,
        status = PASSAGES_COPY.changed(change, list.type),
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
  readonly today: TallyGrimoire["today"];
  readonly changes: TallyChanges;
  readonly busy: boolean;
}

// A tally's change, shown on its card before the server saves it.
interface ShownChange {
  readonly id: SpellId;
  readonly change: TallyChange;
}

function withChange(
  tallies: TallyGrimoire | undefined,
  { id, change }: ShownChange,
): TallyGrimoire | undefined {
  if (tallies === undefined) {
    return;
  }
  return withTallyChange(tallies, id, change);
}

function useTallyCards(
  questId: GrimoireId,
  tallies: TallyGrimoire | undefined,
  passageBusy: boolean,
): (item: Spell) => TallyOf | undefined {
  const report = useGrimoireActionNotification();
  const { start, busy } = useGrimoireAction(
    ({ id, change }: ShownChange): Promise<GrimoireActionResult> => {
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
  return function cardOf(item: Spell): TallyOf | undefined {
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
      busy: busy || passageBusy,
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

function editorFor(type: PassageKind): EditorOptions {
  return {
    label: PASSAGES_COPY.editSpell(type),
    save: PASSAGES_COPY.saveEdit,
    maxLength: spellLimit(type),
    multiline: type === "quick-note",
    validate: (value: string): ReturnType<EditorOptions["validate"]> => {
      const text = spellText(type).safeParse(value).data;
      if (text === undefined) {
        return { problem: PASSAGES_COPY.changeProblems["invalid-text"] };
      }
      return { text };
    },
  };
}

export type { PassageChangeAction, PassageChanges, TallyOf };
export { editorFor, usePassageChangeAction, usePassageChanges, useTallyCards };
