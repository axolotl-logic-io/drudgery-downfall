import { z } from "zod";
import { TASK_NUMBER } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { ONE_OFF_FIELDS } from "@/server/features/inbox/one-off-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

// A task by its grimoire and its number there.
const INBOX_TASK_ADDRESS = z.object({
  grimoireId: GRIMOIRE_ID,
  number: TASK_NUMBER,
});

type InboxTaskAddress = z.infer<typeof INBOX_TASK_ADDRESS>;

// Snoozes a task or ends its snooze, or ends every snooze of the user's.
const SNOOZE_CHANGE = z.discriminatedUnion("kind", [
  INBOX_TASK_ADDRESS.extend({
    kind: z.literal("snooze"),
    snoozed: z.boolean(),
  }),
  z.object({ kind: z.literal("unsnooze-all") }),
]);

type SnoozeChange = z.infer<typeof SNOOZE_CHANGE>;

// What the user does in their Inbox.
type InboxChange =
  SnoozeChange | (InboxTaskAddress & { readonly kind: "check-off" });

// An unfinished task that doesn't repeat, with the grimoire it is in.
type OneOffTask = Row<typeof ONE_OFF_FIELDS>;

// An unfinished recurring task, with the grimoire it is in and today's date
// there, which its check-off is for.
interface RecurringTask {
  readonly number: number;
  readonly text: string;
  readonly cadence: Cadence;
  readonly grimoire: { readonly id: GrimoireId; readonly name: string };
  readonly today: LocalDate;
}

// An unfinished task, and whether the user snoozed it today, which hides it from
// their Inbox.
type InboxTask = (
  | (RecurringTask & { readonly kind: "recurring" })
  | (OneOffTask & { readonly kind: "one-off" })
) & { readonly snoozed: boolean };

export type {
  InboxChange,
  InboxTask,
  InboxTaskAddress,
  OneOffTask,
  SnoozeChange,
};
export { SNOOZE_CHANGE };
