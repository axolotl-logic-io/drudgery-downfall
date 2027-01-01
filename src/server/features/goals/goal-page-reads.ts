import { and, eq, type SQL, sql } from "drizzle-orm";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalHistory } from "@/domain/features/goals/goal-history.ts";
import type { GoalView } from "@/domain/features/goals/goal-view.ts";
import type { GoalPeople } from "@/domain/features/goals/membership.ts";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import { CONTENT_OF, type Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { HabitGoal } from "@/domain/features/streaks/habit-goal.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import { GOAL_ID, type GoalId, type UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import {
  type EssayContent,
  essayContentColumn,
  toEssayContent,
} from "@/server/features/essays/essay-content-reads.ts";
import { folioColumn } from "@/server/features/goals/folio-columns.ts";
import { type Folio, toFolio } from "@/server/features/goals/folio-reads.ts";
import { historyColumn, toGoalHistory } from "@/server/features/goals/goal-history-reads.ts";
import { goalFields, toGoal } from "@/server/features/goals/goal-reads.ts";
import { SHARING_COLUMNS } from "@/server/features/goals/goal-sharing.ts";
import { peopleColumn, toGoalPeople } from "@/server/features/goals/membership-reads.ts";
import { currentGoal, itemCollection, itemColumn } from "@/server/features/passages/item-reads.ts";
import { isGoalLabel } from "@/server/features/passages/label-reads.ts";
import { movesColumn, toMoveChoices } from "@/server/features/passages/passage-move-reads.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { habitsColumn, recentHabits } from "@/server/features/streaks/habit-reads.ts";
import { tallyColumn } from "@/server/features/tallies/tally-reads.ts";
import { toZoteroPassage, zoteroColumn } from "@/server/features/zotero/zotero-passage-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { secondsToMidnight } from "@/server/shared/db/goal-read-cache.ts";
import { dateInTimeZone } from "@/server/shared/db/goal-today.ts";
import { goalOpenTo, passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { readObject, readWhen } from "@/server/shared/db/read-rows.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

type GoalSection =
  | {
      readonly kind: "contents";
      readonly folio: Folio;
      readonly habits: HabitGoal;
      readonly moveGoals: readonly MoveGoal[];
    }
  | {
      readonly kind: "history";
      readonly history: GoalHistory;
    }
  | {
      readonly kind: "members";
      readonly people: GoalPeople;
    }
  | {
      /** An old address, of a collection or a label. Neither has a page now. */
      readonly kind: "collection";
    }
  | {
      readonly kind: "missing";
      /** The goal that the part or item at this address moved to. */
      readonly movedTo: GoalId | null;
    }
  | {
      readonly kind: "item";
      /** The collection that has the item. */
      readonly passage: Passage;
      readonly item: Task;
      readonly history: ItemHistory;
      readonly today: LocalDate;
      readonly moveGoals: readonly MoveGoal[];
      readonly tallies?: TallyGoal;
    }
  | {
      readonly kind: "essay";
      readonly passage: Passage;
      readonly essay: EssayContent;
      readonly moveGoals: readonly MoveGoal[];
    }
  | {
      readonly kind: "zotero";
      readonly passage: Passage;
      readonly zotero: ZoteroPassage;
      readonly moveGoals: readonly MoveGoal[];
    };

interface GoalPage {
  readonly goal: Goal;
  readonly section: GoalSection;
}

const TODAY: SQL<string> = dateInTimeZone(databaseInstant(), sql`${users.timeZone}`);

const DATED: ReadonlySet<GoalSection["kind"]> = new Set(["contents", "history", "item", "essay"]);

type ValueOf<F extends (...parameters: never) => SQL> = ReturnType<F>["_"]["type"];

interface Content {
  readonly people: ValueOf<typeof peopleColumn> | null;
  /** The goals that the page's items can move to. */
  readonly moves: ValueOf<typeof movesColumn> | null;
  readonly folio: ValueOf<typeof folioColumn> | null;
  readonly habits: ValueOf<typeof habitsColumn> | null;
  readonly history: ValueOf<typeof historyColumn> | null;
  readonly item: {
    readonly row: ValueOf<typeof itemColumn>;
    readonly today: LocalDate;
    readonly tallies: ValueOf<typeof tallyColumn> | null;
  } | null;
  readonly essay: ValueOf<typeof essayContentColumn> | null;
  readonly zotero: ValueOf<typeof zoteroColumn> | null;
  readonly isLabel: boolean | null;
  readonly movedTo: GoalId | null;
}

type ContentColumns = {
  readonly [Name in keyof Content]: SQL<Content[Name]>;
};

const NONE: SQL<null> = sql<null>`null`;
const NO_CONTENT: ContentColumns = {
  people: NONE,
  moves: NONE,
  folio: NONE,
  habits: NONE,
  history: NONE,
  item: NONE,
  essay: NONE,
  zotero: NONE,
  isLabel: NONE,
  movedTo: NONE,
};

function contentColumns(user: UserId, goal: GoalId, { section, citing }: GoalView): ContentColumns {
  if (section === "members") {
    return { ...NO_CONTENT, people: peopleColumn(user) };
  }
  if (section === "history") {
    return { ...NO_CONTENT, history: historyColumn(user, TODAY) };
  }
  const moves = movesColumn(user, goal);
  if (section === "overview") {
    return { ...NO_CONTENT, moves, folio: folioColumn(user), habits: habitsColumn(user) };
  }
  const { type } = passages;
  const today = sql<string>`${TODAY}::text`;
  const isTally = eq(type, "tally");
  const isMissing = sql`${passages.id} is null`;
  const isPart = sql`${passages.id} = ${section}::uuid`;
  const item = readObject({
    row: itemColumn(user, section),
    today,
    tallies: readWhen(isTally, tallyColumn(user, TODAY, { only: section })),
  });
  return {
    ...NO_CONTENT,
    moves,
    item: readWhen(sql`not ${isPart}`, item),
    essay: readWhen(eq(type, "essay"), essayContentColumn(user, citing)),
    zotero: readWhen(eq(type, "zotero-collection"), zoteroColumn(user)),
    isLabel: readWhen(isMissing, isGoalLabel(user, section)),
    movedTo: readWhen(isMissing, currentGoal(user, section)),
  };
}

function contentRead<T>(content: T | null): T {
  if (content === null) {
    throw new Error("The page's read came back empty");
  }
  return content;
}

function toSection(
  user: UserId,
  goal: Goal,
  row: Content & { readonly passage: Passage | null },
): {
  readonly section: GoalSection;
  readonly open?: readonly GoalId[];
} {
  const { people, moves, folio, history, passage, essay, zotero } = row;
  if (people !== null) {
    return { section: { kind: "members", people: toGoalPeople(people) } };
  }
  if (history !== null) {
    return { section: { kind: "history", history: toGoalHistory(goal.id, history) } };
  }
  const { choices: moveGoals, open } = toMoveChoices(user, contentRead(moves));
  if (folio !== null) {
    const { today } = folio;
    const habits = {
      goal: { id: goal.id, name: goal.name },
      today,
      habits: recentHabits(contentRead(row.habits), today),
    };
    return {
      section: { kind: "contents", folio: toFolio(goal.id, folio), habits, moveGoals },
      open,
    };
  }
  if (passage === null) {
    const { isLabel, movedTo } = row;
    if (isLabel === true) {
      return { section: { kind: "collection" } };
    }
    return {
      section: { kind: "missing", movedTo },
      open: movedTo === null ? [] : [movedTo],
    };
  }
  if (row.item !== null) {
    const { row: found, today, tallies } = row.item;
    const { since, checkOffs, totals, ...item } = contentRead(found);
    return {
      section: {
        kind: "item",
        passage,
        item,
        history: { since, checkOffs, totals },
        today,
        moveGoals,
        ...(tallies !== null && { tallies: { today, tallies } }),
      },
      open,
    };
  }
  const kind = CONTENT_OF[passage.type];
  switch (kind) {
    case "essay":
      return {
        section: { kind, passage, essay: toEssayContent(contentRead(essay)), moveGoals },
        open,
      };
    case "zotero":
      return {
        section: { kind, passage, zotero: toZoteroPassage(passage, zotero), moveGoals },
        open,
      };
    case "list":
      return { section: { kind: "collection" } };
    default:
      return kind satisfies never;
  }
}

async function readGoalPage(
  user: UserId,
  id: string,
  view: GoalView,
): Promise<GoalPage | undefined> {
  const goal = GOAL_ID.safeParse(id).data;
  if (goal === undefined) {
    return undefined;
  }
  return await readPage(user, goal, view);
}

/** Joins the part at the address, or the collection of the item at the address. */
function isPassageShown(user: UserId, { section }: GoalView): SQL | undefined {
  if (section === "overview" || section === "history" || section === "members") {
    return sql`false`;
  }
  return and(
    sql`${passages.id} in (${section}::uuid, ${itemCollection(user, section)})`,
    eq(passages.goalId, goals.id),
    passageOpenTo(user),
  );
}

async function readPage(user: UserId, id: GoalId, view: GoalView): Promise<GoalPage | undefined> {
  "use cache";
  return await withAppErrors(
    "readGoalPage",
    async (): Promise<GoalPage | undefined> => {
      const [row] = await getDb()
        .select({
          ...goalFields(user),
          ...SHARING_COLUMNS,
          secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
          passage: PASSAGE_FIELDS,
          ...contentColumns(user, id, view),
        })
        .from(goals)
        .innerJoin(users, eq(users.id, goals.userId))
        .leftJoin(passages, isPassageShown(user, view))
        .where(and(eq(goals.id, id), goalOpenTo(user)));
      if (row === undefined) {
        keepRead(user, [id]);
        return undefined;
      }
      const goal = toGoal(user, row);
      const { section, open = [] } = toSection(user, goal, row);
      let secondsLeft: number | undefined;
      if (DATED.has(section.kind)) {
        ({ secondsLeft } = row);
      }
      keepRead(user, [id, ...open], { secondsLeft });
      return { goal, section };
    },
    user,
  );
}

export type { GoalPage, GoalSection };
export { readGoalPage };
