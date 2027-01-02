import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { savedParagraph } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import {
  type MissedMorning,
  missedMorning,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { fromHome, fromPassage } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { GNOME, TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { onceA, testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight, startedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { removeEssay } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { removeFromGoal } from "@/server/features/goals/membership-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";
import { localDate } from "@/shared/local-date.ts";
import {
  bothOutcomes,
  changeTasks,
  type FinishedFights,
  finishedFights,
  outcomeFor,
  withCheckOffs,
} from "./finished-fights-test-kit.ts";

function markYesterday(setup: MissedMorning, isDone: boolean): ReturnType<typeof fromHome> {
  return fromHome(setup.owner, setup, isDone, {
    task: setup.floss,
    date: localDate(daysFromNow(-1), "UTC"),
  });
}

async function moveStretch(setup: MissedMorning): Promise<unknown> {
  const destination = await testData(setup.owner).goal("Evening");
  const { tasks } = await startingPassages(setup.owner.id, destination.id);
  return await changeTasks(setup, {
    kind: "move",
    id: setup.stretch.id,
    destination: tasks.id,
    destinationGoal: destination.id,
  });
}

interface PastChange {
  readonly change: string;
  readonly write: (setup: FinishedFights) => Promise<unknown>;
  readonly earned?: number;
}

const PAST_CHANGES: readonly PastChange[] = [
  {
    change: "the uncheck of the task that ended it",
    write: (setup: FinishedFights) => fromPassage(setup.owner, setup, false, setup.floss),
    earned: -1,
  },
  {
    change: "the Undo of the check-off that ended it",
    write: (setup: FinishedFights) => changeTasks(setup, { kind: "undo", version: setup.version }),
    earned: -1,
  },
  {
    change: "a late check-off, which earns",
    write: (setup: FinishedFights) => markYesterday(setup, true),
    earned: 1,
  },
  {
    change: "a check-off for a day weeks ago, which earns",
    write: (setup: FinishedFights) =>
      fromHome(setup.owner, setup, true, {
        task: setup.floss,
        date: localDate(daysFromNow(-20), "UTC"),
      }),
    earned: 1,
  },
  {
    change: "a late check-off taken back",
    write: async (setup: FinishedFights) => {
      await markYesterday(setup, true);
      await markYesterday(setup, false);
    },
  },
  {
    change: "a new schedule",
    write: (setup: FinishedFights) =>
      changeTasks(setup, {
        kind: "edit",
        id: setup.stretch.id,
        text: setup.stretch.text,
        schedule: onceA("monthly"),
      }),
  },
  {
    change: "a task's removal",
    write: (setup: FinishedFights) => changeTasks(setup, { kind: "remove", id: setup.stretch.id }),
  },
  { change: "a task's move to another goal", write: moveStretch },
  {
    change: "the goal's deletion and restoration",
    write: async ({ owner, goal }: FinishedFights) => {
      await changeGoalStatus(owner.id, goal.id, "deleted");
      await changeGoalStatus(owner.id, goal.id, "active");
    },
  },
  {
    change: "the goal's deletion",
    write: ({ owner, goal }: FinishedFights) => changeGoalStatus(owner.id, goal.id, "deleted"),
  },
  {
    change: "the member leaving",
    write: ({ member, goal }: FinishedFights) =>
      removeFromGoal(member.id, {
        goalId: goal.id,
        person: member.id,
      }),
  },
  {
    change: "the member leaving and joining again",
    write: async ({ owner, member, goal }: FinishedFights) => {
      await removeFromGoal(member.id, {
        goalId: goal.id,
        person: member.id,
      });
      await addMember(owner, goal.id, member);
    },
  },
  {
    change: "the owner's new time zone",
    write: ({ owner }: FinishedFights) => saveTimeZone(owner.id, "Pacific/Kiritimati"),
  },
];

describe("a finished fight", () => {
  test.for(PAST_CHANGES)("stays as it was after $change", async ({ write, earned = 0 }) => {
    const setup = await finishedFights();
    const [ownerBefore, memberBefore] = await bothOutcomes(setup);

    await write(setup);

    await expect(bothOutcomes(setup)).resolves.toStrictEqual([
      withCheckOffs(ownerBefore, earned),
      memberBefore,
    ]);
  });

  test("stays as it was after the removal of the essay that won it", async () => {
    const { owner, goal } = await missedMorning();
    await seedFight(owner, TROGLODYTE.id, daysFromNow(-1));
    const address = await testEssay(owner.id, goal.id, "River records");
    const words = 1000;
    savedParagraph(
      await saveParagraph(
        owner.id,
        address,
        { place: { kind: "end" }, text: "river ".repeat(words).trim() },
        new Date(Date.now() - MS_PER_MINUTE),
      ),
    );
    const before = await outcomeFor(owner);

    expect(before.skirmish?.result?.outcome).toBe("slaying");
    await expect(removeEssay(owner.id, address)).resolves.toStrictEqual({ kind: "saved" });

    const after = await outcomeFor(owner);

    expect(after.skirmish).toStrictEqual(before.skirmish);
    expect(after.health).toBe(before.health);
    expect(after.feedback.damage).toStrictEqual(before.feedback.damage);
  });

  test("stays as it was while the next fight follows an uncheck", async () => {
    const setup = await finishedFights();
    const { owner, floss } = setup;
    await fromPassage(owner, setup, false, floss);
    await startedFight(owner.id, GNOME.id);
    await fromPassage(owner, setup, true, floss);
    const hit = await readActivityNow(owner.id);

    expect(hit.skirmish?.hitPointsLeft).toBe(GNOME.hitPoints - 2);

    await fromPassage(owner, setup, false, floss);
    const missed = await readActivityNow(owner.id);

    expect(missed.skirmish?.hitPointsLeft).toBe(GNOME.hitPoints);
    expect(missed.feedback.slain).toMatchObject([{ count: 1 }]);
    expect(missed.feedback.slain).toStrictEqual(hit.feedback.slain);
  });

  test("replays from its facts when its saved result can't be read", async () => {
    const setup = await finishedFights();
    const before = await bothOutcomes(setup);
    await getDb()
      .update(skirmishFighters)
      .set({ result: { outcome: "tied" } })
      .where(eq(skirmishFighters.skirmishId, setup.fight));

    await expect(bothOutcomes(setup)).resolves.toStrictEqual(before);
  });
});
