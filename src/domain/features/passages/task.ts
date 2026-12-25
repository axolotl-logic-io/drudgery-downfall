import { z } from "zod";
import { SPLIT_PARTS } from "@/constants/features/passages/passages.ts";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import { PASSAGE_ID, TASK_TEXT } from "@/domain/features/passages/passage.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import type { TASK_FIELDS } from "@/server/features/passages/task-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

const TASK_ID = z.guid().toLowerCase().brand<"TaskId">();
type TaskId = z.infer<typeof TASK_ID>;

const TASK_NUMBER = z.int32().positive();

type Task = Row<typeof TASK_FIELDS>;

const TASK_CHANGE = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("add"),
    text: TASK_TEXT,
    cadence: z.enum(CADENCES).optional(),
  }),
  z.object({ kind: z.literal("undo"), version: z.number().int().positive() }),
  z.object({
    kind: z.literal("edit"),
    id: TASK_ID,
    text: TASK_TEXT,
    cadence: z.enum(CADENCES).nullable().optional(),
  }),
  z.object({
    kind: z.literal("split"),
    id: TASK_ID,
    texts: z.array(TASK_TEXT).min(SPLIT_PARTS.min).max(SPLIT_PARTS.max),
  }),
  z.object({
    kind: z.literal("check"),
    id: TASK_ID,
    checkedOff: z.boolean(),
  }),
  z.object({ kind: z.literal("remove"), id: TASK_ID }),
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
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
  change: TASK_CHANGE,
});
type PassageChangeRequest = z.infer<typeof PASSAGE_CHANGE_REQUEST>;
type PassageHistoryRequest = Pick<
  PassageChangeRequest,
  "grimoireId" | "passageId"
> & {
  readonly change: Extract<TaskChange, { kind: "undo" }>;
};

interface SavedPassageChange extends SavedAction {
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
export { PASSAGE_CHANGE_REQUEST, TASK_CHANGE, TASK_ID, TASK_NUMBER };
