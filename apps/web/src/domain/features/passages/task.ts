import { z } from "zod";
import { SPLIT_PARTS } from "@/constants/features/passages/passages.ts";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import type { SavedGrimoireAction } from "@/domain/features/grimoires/grimoire-action.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const TASK_ID = z.guid().toLowerCase().brand<"TaskId">();
type TaskId = z.infer<typeof TASK_ID>;

// One of a list's items, as the pages, reads and writes share it, with
// checkedOff as it counts when it was read.
interface Task {
  id: TaskId;
  text: string;
  taskNumber: number | null;
  checkedOff: boolean;
  recurring: boolean;
  cadence: Cadence;
  createdAt: Date;
}

const TASK_CHANGE = z.discriminatedUnion("kind", [
  // A new list item, with an optional cadence for a task.
  z.object({
    kind: z.literal("add"),
    text: z.string(),
    cadence: z.enum(CADENCES).optional(),
  }),
  z.object({ kind: z.literal("undo"), version: z.number().int().positive() }),
  z.object({ kind: z.literal("redo"), version: z.number().int().positive() }),
  // A text edit can also set a task's cadence. Omit it to keep the cadence.
  z.object({
    kind: z.literal("edit"),
    id: TASK_ID,
    text: z.string(),
    cadence: z.enum(CADENCES).nullable().optional(),
  }),
  // A list item replaced by its parts, in its place: the first part keeps
  // the item, and the rest are new list items after it.
  z.object({
    kind: z.literal("split"),
    id: TASK_ID,
    texts: z.array(z.string()).min(SPLIT_PARTS.min).max(SPLIT_PARTS.max),
  }),
  z.object({
    kind: z.literal("check"),
    id: TASK_ID,
    checkedOff: z.boolean(),
  }),
  z.object({ kind: z.literal("remove"), id: TASK_ID }),
  // A list item moved to another list, just before the task before, or to
  // its end when before is omitted or no longer in it.
  z.object({
    kind: z.literal("move"),
    id: TASK_ID,
    destination: PASSAGE_ID,
    destinationGrimoire: GRIMOIRE_ID.optional(),
    before: TASK_ID.optional(),
  }),
  z.object({
    kind: z.literal("place"),
    id: TASK_ID,
    before: TASK_ID.optional(),
  }),
]);

type TaskChange = z.infer<typeof TASK_CHANGE>;

const PASSAGE_CHANGE_REQUEST = z.object({
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID,
  change: TASK_CHANGE,
});
type PassageChangeRequest = z.infer<typeof PASSAGE_CHANGE_REQUEST>;
type PassageHistoryRequest = Pick<
  PassageChangeRequest,
  "questId" | "listId"
> & {
  readonly change: Extract<TaskChange, { kind: "undo" | "redo" }>;
};

// A saved action, with the request for changeTaskAction that reverses what
// it saved, when that can be reversed.
interface SavedPassageChange extends SavedGrimoireAction {
  readonly historyRequest?: PassageHistoryRequest;
}

export type {
  PassageChangeRequest,
  PassageHistoryRequest,
  SavedPassageChange,
  Task,
  TaskChange,
  TaskId,
};
export { PASSAGE_CHANGE_REQUEST, TASK_CHANGE, TASK_ID };
