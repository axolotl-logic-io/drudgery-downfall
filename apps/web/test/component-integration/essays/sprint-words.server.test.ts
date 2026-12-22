import { describe, expect, test } from "vitest";
import type { TimerSchedule } from "@/domain/timer/schedule.ts";
import { saveTimeZone } from "@/server/db/features/accounts/users-writes.ts";
import { saveParagraph } from "@/server/db/features/essays/essay-writes.ts";
import { readExperience } from "@/server/db/features/experience/experience-reads.ts";
import { readSprintWords } from "@/server/db/features/timer/sprint-word-reads.ts";
import { changeFollowedTimer } from "@/shared/rules/timer/sprints.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { savedParagraph, testEssay } from "./essay-test-kit.ts";

const MIDNIGHT = Date.parse("2026-11-15T08:00:00Z");
const MINUTE = 60_000;
const GLOBAL = { startMs: 0, workMinutes: 4, breakMinutes: 1 };
const BEFORE_MIDNIGHT: TimerSchedule = {
  startMs: MIDNIGHT - MINUTE,
  workMinutes: 5,
  breakMinutes: 2,
};
const AFTER_RESTART: TimerSchedule = {
  startMs: MIDNIGHT + 2 * MINUTE,
  workMinutes: 2,
  breakMinutes: 1,
};

const WORK_END = 4;

function at(minutes: number): Date {
  return new Date(MIDNIGHT + minutes * MINUTE);
}

describe("sprint words", () => {
  test("use_case_sprint_words", async () => {
    const [owner, writer, outsider] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
    ]);
    await saveTimeZone(owner.id, "America/Los_Angeles");
    await saveTimeZone(writer.id, "UTC");
    const quest = await testData(owner).quest("Rivers");
    const other = await testData(writer).quest("Mountains");
    await addMember(owner, quest.id, writer);
    const address = await testEssay(owner.id, quest.id, "Rivers Remembered");
    const otherEssay = await testEssay(writer.id, other.id, "A Mountain");
    const { id, version } = savedParagraph(
      await saveParagraph(
        writer.id,
        address,
        { text: "one two three four five six" },
        at(-1),
      ),
    );
    const before = changeFollowedTimer(
      [],
      BEFORE_MIDNIGHT,
      BEFORE_MIDNIGHT.startMs,
    );
    const paused = changeFollowedTimer(before, undefined, MIDNIGHT - 1);
    const resumed = changeFollowedTimer(paused, BEFORE_MIDNIGHT, MIDNIGHT);
    const grimoireTimers = changeFollowedTimer(
      resumed,
      AFTER_RESTART,
      AFTER_RESTART.startMs,
    );
    const global = changeFollowedTimer([], GLOBAL, MIDNIGHT);
    function readGrimoire(): ReturnType<typeof readSprintWords> {
      return readSprintWords(writer.id, quest.id, grimoireTimers, at(WORK_END));
    }

    await expect(
      readSprintWords(outsider.id, quest.id, grimoireTimers, at(WORK_END)),
    ).resolves.toBeUndefined();
    await expect(
      readSprintWords(outsider.id, undefined, global, at(WORK_END)),
    ).resolves.toBeUndefined();
    expect((await readGrimoire())?.sprints).toMatchObject([
      { startMs: BEFORE_MIDNIGHT.startMs, words: 6, writtenToday: false },
    ]);

    await expect(
      doesWriteExpireRead(readGrimoire, () =>
        saveParagraph(
          writer.id,
          address,
          { id, version, text: "one two" },
          at(1),
        ),
      ),
    ).resolves.toBe(true);

    await saveParagraph(
      owner.id,
      address,
      { text: "another person's words" },
      at(1),
    );
    await saveParagraph(writer.id, otherEssay, { text: "Elsewhere" }, at(2));
    await saveParagraph(writer.id, address, { text: "new work" }, at(2));
    await saveParagraph(
      writer.id,
      address,
      { text: "words during the quest break" },
      at(WORK_END),
    );

    await expect(readGrimoire()).resolves.toMatchObject({
      timeZone: "America/Los_Angeles",
      sprints: [
        { startMs: BEFORE_MIDNIGHT.startMs, words: 2, writtenToday: true },
        { startMs: AFTER_RESTART.startMs, words: 2, writtenToday: true },
      ],
    });
    await expect(
      readSprintWords(writer.id, undefined, global, at(WORK_END)),
    ).resolves.toMatchObject({
      timeZone: "UTC",
      sprints: [{ startMs: MIDNIGHT, words: -1, writtenToday: true }],
    });
    expect((await readExperience(writer.id)).counts.writing).toBe(0);
  });
});
