import { z } from "zod";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";

// A task by its grimoire and its number there.
const INBOX_TASK_ADDRESS = z.object({
  grimoireId: GRIMOIRE_ID,
  number: z.number().int().positive(),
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

// An unfinished recurring task, with the grimoire it is in, today's date there,
// and whether the user snoozed it today, which hides it from their Inbox.
interface InboxTask {
  readonly number: number;
  readonly text: string;
  readonly cadence: Cadence;
  readonly grimoire: { readonly id: GrimoireId; readonly name: string };
  readonly today: LocalDate;
  readonly snoozed: boolean;
}

export type { InboxChange, InboxTask, InboxTaskAddress, SnoozeChange };
export { SNOOZE_CHANGE };
