import type {
  GoalNameMatch,
  GoalSearch,
  GoalSearchGoal,
  PassageMatch,
} from "@/domain/features/goals/goal-search.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import type { Label } from "@/domain/features/passages/label.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import {
  LIST_PASSAGE_KIND,
  type Passage,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type { Tally } from "@/domain/features/tallies/tally.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { isResting, secondsToRest } from "@/rules/features/goals/resting.ts";
import {
  MAX_MATCHES,
  readSearchRows,
  type SearchGoal,
  type SearchRow,
} from "@/server/features/goals/goal-search-rows.ts";
import { sharingOf } from "@/server/features/goals/goal-sharing.ts";
import { toPendingGoals } from "@/server/features/goals/pending-invitation-reads.ts";
import { keepReadToday } from "@/server/shared/db/goal-read-cache.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface GoalSearchPage extends GoalSearch {
  readonly pending: readonly PendingGoal[];
}

interface FoundPassage {
  readonly passage: Passage;
  readonly isNamed: boolean;
  readonly contents: Task[];
  readonly matches: TaskId[];
  readonly tallies: Tally[];
}

interface FoundGoal {
  readonly goal: GoalSearchGoal;
  readonly createdAt: Date;
  readonly lastActive: Date;
  readonly nextTaskNumber: number;
  readonly labels: readonly Label[];
  readonly today: LocalDate;
  readonly resting: boolean;
  readonly secondsLeft: number;
  readonly passages: Map<PassageId, FoundPassage>;
}

function toFoundGoal(user: UserId, row: SearchGoal): FoundGoal {
  return {
    goal: {
      id: row.id,
      name: row.name,
      status: row.status,
      sharing: sharingOf(user, row),
    },
    createdAt: row.createdAt,
    lastActive: row.lastActive,
    nextTaskNumber: row.nextTaskNumber,
    labels: row.labels,
    today: row.today,
    resting: isResting(row, row.now),
    secondsLeft: Math.min(row.secondsLeft, secondsToRest(row, row.now) ?? row.secondsLeft),
    passages: new Map(),
  };
}

function addPassage(
  goal: FoundGoal,
  { passage, isNamed, task, isFound, days, sum }: SearchRow,
): void {
  if (passage === null) {
    return;
  }
  const found = goal.passages.get(passage.id) ?? {
    passage,
    isNamed: isNamed === true,
    contents: [],
    matches: [],
    tallies: [],
  };
  goal.passages.set(passage.id, found);
  if (task === null) {
    return;
  }
  found.contents.push(task);
  if (isFound === true) {
    found.matches.push(task.id);
  }
  if (passage.type === "tally") {
    found.tallies.push({
      id: task.id,
      passageId: passage.id,
      text: task.text,
      days: days ?? [],
      sum: sum ?? "0",
    });
  }
}

function foundGoals(user: UserId, rows: readonly SearchRow[]): FoundGoal[] {
  const goals = new Map<GoalId, FoundGoal>();
  for (const row of rows) {
    const { goal } = row;
    if (goal === null) {
      continue;
    }
    const found = goals.get(goal.id) ?? toFoundGoal(user, goal);
    goals.set(goal.id, found);
    addPassage(found, row);
  }
  return [...goals.values()];
}

function moveChoices(goals: readonly FoundGoal[]): MoveGoal[] {
  return goals
    .toSorted((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
    .map(({ goal, nextTaskNumber, labels, passages: found }) => ({
      id: goal.id,
      name: goal.name,
      active: goal.status === "active",
      sharing: goal.sharing,
      nextTaskNumber,
      labels,
      passages: Array.from(found.values(), ({ passage }) => passage).filter(
        ({ type }) => LIST_PASSAGE_KIND.safeParse(type).success,
      ),
    }));
}

function passageMatches(goals: readonly FoundGoal[]): PassageMatch[] {
  const choices = moveChoices(goals);
  const all = goals.flatMap((found) => {
    const { goal, today } = found;
    const moveGoals = choices.filter(({ id, active }) => active || id === goal.id);
    return Array.from(
      found.passages.values(),
      ({ passage, isNamed, contents, matches, tallies }) => {
        const match: PassageMatch = {
          goal,
          passage,
          matches,
          contents,
          tallies: undefined,
          moveGoals: [],
        };
        if (matches.length === 0) {
          return { isNamed, match };
        }
        if (passage.type !== "tally") {
          return { isNamed, match: { ...match, moveGoals } };
        }
        const totals = { today, tallies };
        return { isNamed, match: { ...match, moveGoals, tallies: totals } };
      },
    );
  });
  const named = all.filter(({ isNamed }) => isNamed).slice(0, MAX_MATCHES);
  const shown = new Set(named);
  const others = all.filter((each) => !shown.has(each) && each.match.matches.length > 0);
  return [...named, ...others].map(({ match }) => match);
}

function nameMatches(goals: readonly FoundGoal[], search: string): GoalNameMatch[] {
  const text = search.toLocaleLowerCase();
  return goals
    .filter(({ goal }) => goal.name.toLocaleLowerCase().includes(text))
    .toSorted((left, right) => right.lastActive.getTime() - left.lastActive.getTime())
    .map(({ goal, resting }) => ({ goal, resting }));
}

async function searchGoals(user: UserId, search: string): Promise<GoalSearchPage> {
  "use cache";
  return await withAppErrors(
    "searchGoals",
    async () => {
      const rows = await readSearchRows(user, search);
      const goals = foundGoals(user, rows);
      const pending = toPendingGoals(rows);
      keepReadToday(
        user,
        goals.map(({ goal, secondsLeft }) => ({
          id: goal.id,
          secondsLeft,
        })),
        pending.map(({ goalId }) => goalId),
      );
      return {
        goals: nameMatches(goals, search),
        passages: passageMatches(goals),
        pending,
      };
    },
    user,
  );
}

export { searchGoals };
