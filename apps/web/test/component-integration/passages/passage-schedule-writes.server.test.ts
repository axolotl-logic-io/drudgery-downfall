// What changing a passage's schedules sends to the database.
import { describe, expect, test } from "vitest";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  PassageSchedule,
  ScheduleRequest,
} from "@/domain/features/schedules/passage-schedule.ts";
import { readPassageSchedules } from "@/server/db/features/schedules/passage-schedule-reads.ts";
import {
  removePassageSchedule,
  savePassageSchedule,
} from "@/server/db/features/schedules/schedule-writes.ts";
import type { PassageAddress } from "@/server/db/shared/grimoire-write-lock.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { writeOnceRemoved } from "../../support/test-database/lock-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { tagsExpiredBy } from "../test-database/read-cache-test-kit.ts";

const MANY_SCHEDULES = 12;
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const REQUEST: ScheduleRequest = {
  days: [1],
  startMinute: 60,
  endMinute: 120,
  color: 1,
};

type User = Awaited<ReturnType<typeof testUser>>;

interface ScheduledPassage {
  readonly owner: User;
  readonly at: PassageAddress;
  // Another passage of the same quest.
  readonly other: PassageId;
  readonly schedules: readonly PassageSchedule[];
}

// A passage with count schedules that all start at once.
async function scheduledPassage(count: number): Promise<ScheduledPassage> {
  const owner = await testUser();
  const { id: questId } = await testData(owner).quest();
  const [tasks, ideas] = await readPassages(owner.id, questId);
  requireTestCondition(
    tasks !== undefined && ideas !== undefined,
    "A new quest has Tasks and Ideas",
  );
  const at = { questId, listId: tasks.id };
  await Promise.all(
    Array.from({ length: count }, () =>
      savePassageSchedule(owner.id, at, REQUEST),
    ),
  );
  const schedules = await readPassageSchedules(owner.id, at);
  requireTestCondition(schedules?.length === count, "Every schedule is saved");
  return { owner, at, other: ideas.id, schedules };
}

describe("a schedule change", () => {
  test.each([1, MANY_SCHEDULES])(
    "locks, then writes once and answers the reads' schedules, with %d schedules",
    async (count) => {
      const { owner, at, schedules } = await scheduledPassage(count);
      const [first] = schedules;
      requireTestCondition(first !== undefined, "A schedule is saved");
      const answers: unknown[] = [];
      const reads: unknown[] = [];
      async function changeAndRead(
        change: () => Promise<readonly PassageSchedule[] | undefined>,
      ): Promise<number> {
        const sent = await statementsOf(async () => {
          answers.push(await change());
        });
        reads.push(await readPassageSchedules(owner.id, at));
        return sent.length;
      }

      await expect(
        changeAndRead(() => savePassageSchedule(owner.id, at, REQUEST)),
      ).resolves.toBe(2);
      await expect(
        changeAndRead(() =>
          savePassageSchedule(
            owner.id,
            at,
            { ...REQUEST, days: [0, 2], startMinute: 0 },
            first.id,
          ),
        ),
      ).resolves.toBe(2);
      await expect(
        changeAndRead(() => removePassageSchedule(owner.id, at, first.id)),
      ).resolves.toBe(2);
      expect(answers).toStrictEqual(reads);
      expect(answers).toMatchObject([
        { length: count + 1 },
        { length: count + 1, 0: { id: first.id, days: [0, 2] } },
        { length: count },
      ]);
    },
  );

  test("removing the last schedule answers with none", async () => {
    const { owner, at, schedules } = await scheduledPassage(1);

    await expect(
      removePassageSchedule(owner.id, at, schedules[0]?.id ?? ""),
    ).resolves.toStrictEqual([]);
  });

  test("a schedule or passage that isn't there changes and expires nothing", async () => {
    const { owner, at, other, schedules } = await scheduledPassage(1);
    const [first] = schedules;
    requireTestCondition(first !== undefined, "A schedule is saved");
    const elsewhere = { ...at, listId: other };
    const answers: unknown[] = [];

    await expect(
      tagsExpiredBy(async () => {
        answers.push(
          await savePassageSchedule(owner.id, at, REQUEST, UNKNOWN_ID),
          await savePassageSchedule(owner.id, elsewhere, REQUEST, first.id),
          await removePassageSchedule(owner.id, at, UNKNOWN_ID),
          await removePassageSchedule(owner.id, elsewhere, first.id),
        );
      }),
    ).resolves.toStrictEqual(new Set());
    expect(answers.every((answer) => answer === undefined)).toBe(true);
    await expect(readPassageSchedules(owner.id, at)).resolves.toStrictEqual(
      schedules,
    );
  });

  test("a member removed while their removal of a schedule waits removes nothing", async () => {
    const { owner, at, schedules } = await scheduledPassage(1);
    const member = await testUser();
    await addMember(owner, at.questId, member);

    await expect(
      writeOnceRemoved(member.id, at.questId, () =>
        removePassageSchedule(member.id, at, schedules[0]?.id ?? ""),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: undefined }]);
    await expect(readPassageSchedules(owner.id, at)).resolves.toStrictEqual(
      schedules,
    );
  });
});
