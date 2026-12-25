import { describe, expect, test } from "vitest";
import {
  savedParagraph,
  testEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { readSprintWordsAction } from "@/actions/features/timer/sprint-action.ts";
import {
  MS_PER_DAY,
  MS_PER_HOUR,
  MS_PER_MINUTE,
} from "@/constants/shared/time.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { readSprintWords } from "@/server/features/timer/sprint-word-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import {
  changeFollowedTimer,
  stopFollowedTimer,
} from "@/util/features/timer/sprints.ts";

const MIDNIGHT = Date.parse("2026-11-15T08:00:00Z");
const GLOBAL = { startMs: 0, workMinutes: 4, breakMinutes: 1 };
const BEFORE_MIDNIGHT: TimerSchedule = {
  startMs: MIDNIGHT - MS_PER_MINUTE,
  workMinutes: 5,
  breakMinutes: 2,
};
const AFTER_RESTART: TimerSchedule = {
  startMs: MIDNIGHT + 2 * MS_PER_MINUTE,
  workMinutes: 2,
  breakMinutes: 1,
};

const RESTART = 3;
const AFTER_STOP: TimerSchedule = {
  startMs: MIDNIGHT + RESTART * MS_PER_MINUTE,
  workMinutes: 2,
  breakMinutes: 1,
};

const WORK_END = 4;

function at(minutes: number): Date {
  return new Date(MIDNIGHT + minutes * MS_PER_MINUTE);
}

describe("sprint words", () => {
  test("a sprint counts only the user's own words from its work period, in one grimoire or in all of them", async () => {
    const [owner, writer, outsider] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
    ]);
    await saveTimeZone(owner.id, "America/Los_Angeles");
    await saveTimeZone(writer.id, "UTC");
    const grimoire = await testData(owner).grimoire("Rivers");
    const other = await testData(writer).grimoire("Mountains");
    await addMember(owner, grimoire.id, writer);
    const address = await testEssay(owner.id, grimoire.id, "Rivers Remembered");
    const otherEssay = await testEssay(writer.id, other.id, "A Mountain");
    const { id, version } = savedParagraph(
      await saveParagraph(
        writer.id,
        address,
        { place: { kind: "end" }, text: "one two three four five six" },
        at(-1),
      ),
    );
    const before = changeFollowedTimer(
      [],
      BEFORE_MIDNIGHT,
      BEFORE_MIDNIGHT.startMs,
    );
    const replaced = changeFollowedTimer(before, GLOBAL, MIDNIGHT - 1);
    const rejoined = changeFollowedTimer(replaced, BEFORE_MIDNIGHT, MIDNIGHT);
    const grimoireTimers = changeFollowedTimer(
      rejoined,
      AFTER_RESTART,
      AFTER_RESTART.startMs,
    );
    const global = changeFollowedTimer([], GLOBAL, MIDNIGHT);
    function readGrimoire(): ReturnType<typeof readSprintWords> {
      return readSprintWords(writer, grimoire.id, grimoireTimers, at(WORK_END));
    }

    await expect(
      readSprintWords(outsider, grimoire.id, grimoireTimers, at(WORK_END)),
    ).resolves.toBeUndefined();
    await expect(
      readSprintWords(outsider, undefined, global, at(WORK_END)),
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
      { place: { kind: "end" }, text: "another person's words" },
      at(1),
    );
    await saveParagraph(
      writer.id,
      otherEssay,
      { place: { kind: "end" }, text: "Elsewhere" },
      at(2),
    );
    await saveParagraph(
      writer.id,
      address,
      { place: { kind: "end" }, text: "new work" },
      at(2),
    );
    await saveParagraph(
      writer.id,
      address,
      { place: { kind: "end" }, text: "words during the grimoire break" },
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
      readSprintWords(writer, undefined, global, at(WORK_END)),
    ).resolves.toMatchObject({
      timeZone: "UTC",
      sprints: [{ startMs: MIDNIGHT, words: -1, writtenToday: true }],
    });
    expect((await readExperience(writer.id)).counts.writing).toBe(0);
  });

  // Kiritimati's day starts 14 hours before UTC's, and the day of the zone
  // west of it all 12 hours after.
  test.for([
    ["Pacific/Kiritimati", "2026-11-14T10:00:00Z"],
    ["Etc/GMT+12", "2026-11-14T12:00:00Z"],
    ["Asia/Kolkata", "2026-11-14T18:30:00Z"],
  ] as const)(
    "a grimoire's sprints count from the start of the day in %s",
    async ([timeZone, midnight]) => {
      const owner = await testUser();
      await saveTimeZone(owner.id, timeZone);
      const grimoire = await testData(owner).grimoire("Rivers");
      const address = await testEssay(owner.id, grimoire.id, "Rivers");
      const dayStart = Date.parse(midnight);
      const now = new Date(dayStart + MS_PER_DAY - 1);
      const hourly = { startMs: 0, workMinutes: 25, breakMinutes: 5 };
      const timers = changeFollowedTimer([], hourly, dayStart - MS_PER_DAY);
      await saveParagraph(
        owner.id,
        address,
        { place: { kind: "end" }, text: "the day before" },
        new Date(dayStart - MS_PER_HOUR + 1),
      );
      await saveParagraph(
        owner.id,
        address,
        { place: { kind: "end" }, text: "today" },
        new Date(dayStart),
      );

      await expect(
        readSprintWords(owner, grimoire.id, timers, now),
      ).resolves.toStrictEqual({
        msUntilNextDay: 1,
        timeZone,
        sprints: [
          { schedule: hourly, startMs: dayStart, words: 1, writtenToday: true },
        ],
      });
    },
  );

  test("a stopped timer's sprint keeps its words and counts no later ones", async () => {
    const user = await testUser();
    await saveTimeZone(user.id, "America/Los_Angeles");
    const grimoire = await testData(user).grimoire("Rivers");
    const address = await testEssay(user.id, grimoire.id, "Rivers");
    const stopped = stopFollowedTimer(
      changeFollowedTimer([], GLOBAL, MIDNIGHT),
      MIDNIGHT + 2 * MS_PER_MINUTE,
    );
    const again = changeFollowedTimer(stopped, AFTER_STOP, AFTER_STOP.startMs);
    await saveParagraph(
      user.id,
      address,
      { place: { kind: "end" }, text: "one two three" },
      at(1),
    );
    await saveParagraph(
      user.id,
      address,
      { place: { kind: "end" }, text: "after the stop" },
      at(2),
    );
    await saveParagraph(
      user.id,
      address,
      { place: { kind: "end" }, text: "started again" },
      at(RESTART),
    );

    await expect(
      readSprintWords(user, grimoire.id, stopped, at(WORK_END)),
    ).resolves.toMatchObject({
      sprints: [{ startMs: MIDNIGHT, words: 3, writtenToday: true }],
    });
    await expect(
      readSprintWords(user, grimoire.id, again, at(WORK_END)),
    ).resolves.toMatchObject({
      sprints: [
        { startMs: MIDNIGHT, words: 3 },
        { startMs: AFTER_STOP.startMs, words: 2 },
      ],
    });
  });

  test("the timer's words come from every grimoire or from one, for the user's own account", async () => {
    const user = await testUser();
    const [first, second] = await Promise.all([
      testData(user).grimoire("Rivers"),
      testData(user).grimoire("Mountains"),
    ]);
    await signIn(user);
    const everywhere = { account: user.id };
    const inGrimoire = { account: user.id, grimoireId: first.id };

    await expect(readSprintWordsAction(everywhere)).resolves.toBeUndefined();

    await getDb()
      .insert(accountTimers)
      .values({
        userId: user.id,
        revision: 1,
        history: changeFollowedTimer([], GLOBAL, Date.now()),
      });
    const essays = await Promise.all([
      testEssay(user.id, first.id, "Rivers"),
      testEssay(user.id, second.id, "Mountains"),
    ]);
    await Promise.all(
      essays.map((address) =>
        saveParagraph(
          user.id,
          address,
          { place: { kind: "end" }, text: "one two" },
          new Date(),
        ),
      ),
    );

    await expect(readSprintWordsAction(everywhere)).resolves.toHaveProperty(
      "sprints",
    );
    await expect(readSprintWordsAction(inGrimoire)).resolves.toHaveProperty(
      "sprints",
    );
  });
});
