import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type {
  HOME_GOAL_FIELDS,
  HOME_PART_FIELDS,
  HOME_TASK_FIELDS,
  ITEM_RECORD_FIELDS,
} from "@/server/features/home/home-item-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type HomeGoal = Row<typeof HOME_GOAL_FIELDS>;

/** A habit, a tally, or a task that is open or was done in the last week. */
type HomeTask = Row<typeof HOME_TASK_FIELDS>;

/** An essay or a Zotero list. */
type HomePart = Row<typeof HOME_PART_FIELDS>;

/** The days on which someone worked on an item. */
type ItemRecord = Row<typeof ITEM_RECORD_FIELDS>;

/** Everything in someone's active goals, as the database keeps it. */
interface HomeItems {
  readonly goals: readonly HomeGoal[];
  readonly tasks: readonly HomeTask[];
  readonly parts: readonly HomePart[];
  readonly records: readonly ItemRecord[];
}

type ItemId = HomeTask["id"] | HomePart["id"];

type ItemKind = PassageKind;

export type { HomeGoal, HomeItems, HomePart, HomeTask, ItemId, ItemKind, ItemRecord };
