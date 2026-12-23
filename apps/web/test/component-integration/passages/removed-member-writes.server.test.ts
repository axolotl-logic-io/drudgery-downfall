// Writes of a member who is removed while they wait for the quest.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { ScheduleRequest } from "@/domain/features/schedules/passage-schedule.ts";
import { pinGrimoire } from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { savePassageSchedule } from "@/server/features/schedules/schedule-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { grimoirePins } from "@/server/shared/db/tables/grimoire-pins.ts";
import {
  passageSchedules,
  passages,
  tasks,
} from "@/server/shared/db/tables/passages.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { writeOnceRemoved } from "../../support/test-database/lock-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import {
  changeAsMember,
  fromHome,
  fromPassage,
  type SharedTask,
  sharedTask,
} from "./check-off-test-kit.ts";

// What the quest's tables hold, and who pinned it, each table's rows in an
// order of their own: Postgres gives them in any order.
async function rowsIn({ quest, listId }: SharedTask): Promise<unknown> {
  const db = getDb();
  const tables: readonly (readonly unknown[])[] = await Promise.all([
    db.select().from(tasks).where(eq(tasks.questId, quest.id)),
    db.select().from(passages).where(eq(passages.questId, quest.id)),
    db
      .select()
      .from(passageSchedules)
      .where(eq(passageSchedules.listId, listId)),
    db.select().from(events).where(eq(events.questId, quest.id)),
    db.select().from(grimoirePins).where(eq(grimoirePins.questId, quest.id)),
  ]);
  return tables.map((rows) =>
    rows.map((row) => JSON.stringify(row)).toSorted(),
  );
}

const SCHEDULE: ScheduleRequest = {
  days: [1],
  startMinute: 60,
  endMinute: 120,
  color: 1,
};

describe("a write that waits for the quest", () => {
  test.each([
    {
      write: "a check-off from its passage",
      start: (shared: SharedTask) => fromPassage(shared.member, shared, true),
      answer: { result: "missing" },
    },
    {
      write: "a check-off from Home",
      start: (shared: SharedTask) => fromHome(shared.member, shared, true),
      answer: { result: "unavailable" },
    },
    {
      write: "an add",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "add", text: "Run" }),
      answer: { result: "missing" },
    },
    {
      write: "an edit",
      start: (shared: SharedTask) =>
        changeAsMember(shared, {
          kind: "edit",
          id: shared.task.id,
          text: "Run",
        }),
      answer: { result: "missing" },
    },
    {
      write: "a split",
      start: (shared: SharedTask) =>
        changeAsMember(shared, {
          kind: "split",
          id: shared.task.id,
          texts: ["Run"],
        }),
      answer: { result: "missing" },
    },
    {
      write: "a removal",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "remove", id: shared.task.id }),
      answer: { result: "missing" },
    },
    {
      write: "a new place",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "place", id: shared.task.id }),
      answer: { result: "missing" },
    },
    {
      write: "an Undo",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "undo", version: 1 }),
      answer: { result: "missing" },
    },
    {
      write: "a new passage",
      start: ({ member, quest }: SharedTask) =>
        savePassage(member.id, quest.id, { name: "Runs", type: "task" }),
      answer: undefined,
    },
    {
      write: "a passage's new name",
      start: ({ member, quest, listId }: SharedTask) =>
        savePassage(
          member.id,
          quest.id,
          { name: "Runs", type: "task" },
          { listId },
        ),
      answer: undefined,
    },
    {
      write: "a passage's new kind",
      start: ({ member, quest, listId }: SharedTask) =>
        savePassage(
          member.id,
          quest.id,
          { name: "Runs", type: "tally" },
          { listId },
        ),
      answer: undefined,
    },
    {
      write: "a passage that moves to the member's own quest",
      start: async ({ member, quest, listId }: SharedTask) => {
        const { id } = await testData(member).quest();
        return await savePassage(
          member.id,
          quest.id,
          { name: "Runs", type: "task" },
          { listId, destination: id },
        );
      },
      answer: undefined,
    },
    {
      write: "a task that moves to the member's own quest",
      start: async (shared: SharedTask) => {
        const { id } = await testData(shared.member).quest();
        const [list] = await readPassages(shared.member.id, id);
        requireTestCondition(list !== undefined, "Missing list");
        return await changeAsMember(shared, {
          kind: "move",
          id: shared.task.id,
          destination: list.id,
          destinationGrimoire: id,
        });
      },
      answer: { result: "missing" },
    },
    {
      write: "a passage's pin",
      start: ({ member, quest, listId }: SharedTask) =>
        pinPassage(member.id, quest.id, listId, true),
      answer: "missing",
    },
    {
      write: "a quest's pin",
      start: ({ member, quest }: SharedTask) =>
        pinGrimoire(member.id, quest.id, true),
      answer: "missing",
    },
    {
      write: "a schedule",
      start: ({ member, quest, listId }: SharedTask) =>
        savePassageSchedule(member.id, { questId: quest.id, listId }, SCHEDULE),
      answer: undefined,
    },
  ])(
    "saves nothing once its member is removed: $write",
    async ({ start, answer }) => {
      const shared = await sharedTask();
      const before = await rowsIn(shared);

      await expect(
        writeOnceRemoved(shared.member.id, shared.quest.id, () =>
          start(shared),
        ),
      ).resolves.toStrictEqual([{ status: "fulfilled", value: answer }]);
      await expect(rowsIn(shared)).resolves.toStrictEqual(before);
    },
  );
});
