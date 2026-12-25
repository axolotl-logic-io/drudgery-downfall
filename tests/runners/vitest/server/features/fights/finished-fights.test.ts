// A finished fight never changes, whatever a later write does to the tasks,
// words, members and time zones it was fought with.

import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  savedParagraph,
  testEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import {
  type MissedMorning,
  missedMorning,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import {
  fromHome,
  fromPassage,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { GNOME, TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { removeEssay } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import { localDate } from "@/util/shared/local-date.ts";
import {
  bothOutcomes,
  type CheckOffs,
  changeTasks,
  type FinishedFights,
  finishedFights,
  outcomeFor,
  withCheckOffs,
} from "./finished-fights-test-kit.ts";

function markYesterday(
  setup: MissedMorning,
  isDone: boolean,
): ReturnType<typeof fromHome> {
  return fromHome(setup.owner, setup, isDone, {
    task: setup.floss,
    date: localDate(daysFromNow(-1), "UTC"),
  });
}

async function moveStretch(setup: MissedMorning): Promise<unknown> {
  const destination = await testData(setup.owner).grimoire("Evening");
  const { tasks } = await startingPassages(setup.owner.id, destination.id);
  return await changeTasks(setup, {
    kind: "move",
    id: setup.stretch.id,
    destination: tasks.id,
    destinationGrimoire: destination.id,
  });
}

interface PastChange {
  readonly change: string;
  readonly write: (setup: FinishedFights) => Promise<unknown>;
  // The check-offs it leaves each person with, when it changes them.
  readonly owners?: CheckOffs;
  readonly members?: CheckOffs;
}

const PAST_CHANGES: readonly PastChange[] = [
  {
    change: "the uncheck of the task that ended it",
    write: (setup: FinishedFights) =>
      fromPassage(setup.owner, setup, false, setup.floss),
    owners: { earned: -1 },
    members: { healed: -1 },
  },
  {
    change: "the Undo of the check-off that ended it",
    write: (setup: FinishedFights) =>
      changeTasks(setup, { kind: "undo", version: setup.version }),
    owners: { earned: -1 },
    members: { healed: -1 },
  },
  {
    change: "a late check-off, which earns and heals",
    write: (setup: FinishedFights) => markYesterday(setup, true),
    owners: { earned: 1, healed: 1 },
    members: { healed: 1 },
  },
  {
    change: "a late check-off taken back",
    write: async (setup: FinishedFights) => {
      await markYesterday(setup, true);
      await markYesterday(setup, false);
    },
  },
  {
    change: "a new cadence",
    write: (setup: FinishedFights) =>
      changeTasks(setup, {
        kind: "edit",
        id: setup.stretch.id,
        text: setup.stretch.text,
        cadence: "monthly",
      }),
  },
  {
    change: "a task's removal",
    write: (setup: FinishedFights) =>
      changeTasks(setup, { kind: "remove", id: setup.stretch.id }),
  },
  { change: "a task's move to another grimoire", write: moveStretch },
  {
    change: "the grimoire's deletion and restoration",
    write: async ({ owner, grimoire }: FinishedFights) => {
      await changeGrimoireStatus(owner.id, grimoire.id, "deleted");
      await changeGrimoireStatus(owner.id, grimoire.id, "active");
    },
  },
  {
    change: "the grimoire's deletion",
    write: ({ owner, grimoire }: FinishedFights) =>
      changeGrimoireStatus(owner.id, grimoire.id, "deleted"),
  },
  {
    change: "the member leaving",
    write: ({ member, grimoire }: FinishedFights) =>
      removeFromGrimoire(member.id, {
        grimoireId: grimoire.id,
        person: member.id,
      }),
  },
  {
    change: "the member leaving and joining again",
    write: async ({ owner, member, grimoire }: FinishedFights) => {
      await removeFromGrimoire(member.id, {
        grimoireId: grimoire.id,
        person: member.id,
      });
      await addMember(owner, grimoire.id, member);
    },
  },
  {
    change: "the owner's new time zone",
    write: ({ owner }: FinishedFights) =>
      saveTimeZone(owner.id, "Pacific/Kiritimati"),
  },
];

describe("a finished fight", () => {
  test.for(PAST_CHANGES)(
    "stays as it was after $change",
    async ({ write, owners = {}, members = {} }) => {
      const setup = await finishedFights();
      const [ownerBefore, memberBefore] = await bothOutcomes(setup);

      await write(setup);

      await expect(bothOutcomes(setup)).resolves.toStrictEqual([
        withCheckOffs(ownerBefore, owners),
        withCheckOffs(memberBefore, members),
      ]);
    },
  );

  test("stays as it was after the removal of the essay that won it", async () => {
    const { owner, grimoire } = await missedMorning();
    await seedFight(owner, TROGLODYTE.id, daysFromNow(-1));
    const address = await testEssay(owner.id, grimoire.id, "River records");
    const words = 1000;
    savedParagraph(
      await saveParagraph(
        owner.id,
        address,
        { place: { kind: "end" }, text: "river ".repeat(words).trim() },
        // The read uses the database's clock, which can be slightly behind
        // this one, and leaves out words from its future.
        new Date(Date.now() - MS_PER_MINUTE),
      ),
    );
    const before = await outcomeFor(owner);

    expect(before.fightResult?.outcome).toBe("slaying");
    await expect(removeEssay(owner.id, address)).resolves.toBe("removed");

    const after = await outcomeFor(owner);

    expect(after.fightResult).toStrictEqual(before.fightResult);
    expect(after.health).toBe(before.health);
    expect(after.feedback.damage).toStrictEqual(before.feedback.damage);
  });

  test("stays as it was while the next fight follows an uncheck", async () => {
    const setup = await finishedFights();
    const { owner, floss } = setup;
    await fromPassage(owner, setup, false, floss);
    await changeFight(owner.id, { kind: "start", monster: GNOME.id });
    await fromPassage(owner, setup, true, floss);
    const hit = await readActivityNow(owner.id);

    expect(hit.fight?.hitPointsLeft).toBe(GNOME.hitPoints - 2);

    await fromPassage(owner, setup, false, floss);
    const missed = await readActivityNow(owner.id);

    expect(missed.fight?.hitPointsLeft).toBe(GNOME.hitPoints);
    expect(missed.experience.counts.slaying).toBe(1);
    expect(missed.feedback.slain).toStrictEqual(hit.feedback.slain);
  });

  test("replays from its facts when its saved result can't be read", async () => {
    const setup = await finishedFights();
    const before = await bothOutcomes(setup);
    await getDb()
      .update(fightRecords)
      .set({ result: { outcome: "tied" } })
      .where(eq(fightRecords.id, setup.fight));

    await expect(bothOutcomes(setup)).resolves.toStrictEqual(before);
  });
});
