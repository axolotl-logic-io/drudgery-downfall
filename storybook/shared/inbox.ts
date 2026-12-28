import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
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

const DRAFTING = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000921"),
  name: "Drafting",
});
const ERRANDS = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000922"),
  name: "Errands",
});

const INBOX_TASKS: readonly InboxTask[] = [
  {
    kind: "recurring",
    ...sampleTask({
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000913"),
      text: "Draft 300 words",
      recurring: true,
      cadence: "daily",
    }),
    taskNumber: 1,
    passage: DRAFTING,
    grimoire: THESIS,
    today: TODAY,
    snoozed: false,
  },
  {
    kind: "recurring",
    ...sampleTask({
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000914"),
      text: "Morning walk",
      recurring: true,
      cadence: "daily",
    }),
    taskNumber: 1,
    passage: ERRANDS,
    grimoire: LIFE,
    today: TODAY,
    snoozed: false,
  },
  {
    kind: "recurring",
    ...sampleTask({
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000915"),
      text: "Send weekly progress note to adviser",
      recurring: true,
      cadence: "weekly",
    }),
    taskNumber: 2,
    passage: DRAFTING,
    grimoire: THESIS,
    today: TODAY,
    snoozed: false,
  },
  {
    kind: "recurring",
    ...sampleTask({
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000916"),
      text: "Back up Zotero library",
      recurring: true,
      cadence: "monthly",
    }),
    taskNumber: 3,
    passage: DRAFTING,
    grimoire: THESIS,
    today: TODAY,
    snoozed: false,
  },
  {
    kind: "one-off",
    ...sampleTask({
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000911"),
      text: "Email the librarian about the missing volume",
    }),
    taskNumber: 4,
    passage: DRAFTING,
    grimoire: THESIS,
    snoozed: false,
  },
  {
    kind: "one-off",
    ...sampleTask({
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000912"),
      text: "Renew passport",
    }),
    taskNumber: 2,
    passage: ERRANDS,
    grimoire: LIFE,
    snoozed: false,
  },
];

const SNOOZED_TASKS: readonly InboxTask[] = INBOX_TASKS.map((task) => ({
  ...task,
  snoozed: true,
}));

const AWAKE_COUNT = 4;

const PARTLY_SNOOZED_TASKS: readonly InboxTask[] = INBOX_TASKS.map(
  (task, index) => ({ ...task, snoozed: index >= AWAKE_COUNT }),
);

export { INBOX_TASKS, PARTLY_SNOOZED_TASKS, SNOOZED_TASKS };
