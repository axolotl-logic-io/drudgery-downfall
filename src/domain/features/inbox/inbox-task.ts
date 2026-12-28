import { z } from "zod";
import { TASK_NUMBER } from "@/domain/features/passages/task.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { ONE_OFF_FIELDS } from "@/server/features/inbox/one-off-reads.ts";
import type { USUAL_PLACE_FIELDS } from "@/server/features/inbox/usual-order-reads.ts";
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

type UsualPlace = Row<typeof USUAL_PLACE_FIELDS>;

interface RecurringTask extends OneOffTask {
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
  UsualPlace,
};
export { SNOOZE_CHANGE };
