import type { InboxTask } from "@/domain/features/inbox/inbox-task.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const THESIS = {
  id: GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000901"),
  name: "Thesis",
};
const LIFE = {
  id: GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000902"),
  name: "Life",
};
const TODAY = "2026-12-23";

const INBOX_TASKS: readonly InboxTask[] = [
  {
    kind: "recurring",
    number: 1,
    text: "Draft 300 words",
    cadence: "daily",
    grimoire: THESIS,
    today: TODAY,
    snoozed: false,
  },
  {
    kind: "recurring",
    number: 1,
    text: "Morning walk",
    cadence: "daily",
    grimoire: LIFE,
    today: TODAY,
    snoozed: false,
  },
  {
    kind: "recurring",
    number: 2,
    text: "Send weekly progress note to adviser",
    cadence: "weekly",
    grimoire: THESIS,
    today: TODAY,
    snoozed: false,
  },
  {
    kind: "recurring",
    number: 3,
    text: "Back up Zotero library",
    cadence: "monthly",
    grimoire: THESIS,
    today: TODAY,
    snoozed: false,
  },
  {
    kind: "one-off",
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000911"),
    passageId: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000921"),
    number: 4,
    text: "Email the librarian about the missing volume",
    grimoire: THESIS,
    snoozed: false,
  },
  {
    kind: "one-off",
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000912"),
    passageId: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000922"),
    number: 2,
    text: "Renew passport",
    grimoire: LIFE,
    snoozed: false,
  },
];

const SNOOZED_TASKS: readonly InboxTask[] = INBOX_TASKS.map((task) => ({
  ...task,
  snoozed: true,
}));

// The name of the story's own button, which isn't part of the Inbox.
const MIDNIGHT = "Story control: pass midnight";

export { INBOX_TASKS, MIDNIGHT, SNOOZED_TASKS };
