import { z } from "zod";
import { TASK_NUMBER } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { ONE_OFF_FIELDS } from "@/server/features/inbox/one-off-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

const INBOX_TASK_ADDRESS = z.object({
  grimoireId: GRIMOIRE_ID,
  number: TASK_NUMBER,
});

type InboxTaskAddress = z.infer<typeof INBOX_TASK_ADDRESS>;

const SNOOZE_CHANGE = z.discriminatedUnion("kind", [
  INBOX_TASK_ADDRESS.extend({
    kind: z.literal("snooze"),
    snoozed: z.boolean(),
  }),
  z.object({ kind: z.literal("unsnooze-all") }),
]);

type SnoozeChange = z.infer<typeof SNOOZE_CHANGE>;

type InboxChange =
  SnoozeChange | (InboxTaskAddress & { readonly kind: "check-off" });

type OneOffTask = Row<typeof ONE_OFF_FIELDS>;

interface RecurringTask {
  readonly number: number;
  readonly text: string;
  readonly cadence: Cadence;
  readonly grimoire: { readonly id: GrimoireId; readonly name: string };
  readonly today: LocalDate;
}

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
