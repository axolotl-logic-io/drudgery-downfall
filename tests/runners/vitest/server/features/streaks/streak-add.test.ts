import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  readStreakGrimoires,
  readStreakTaskPassages,
} from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { matching } from "#tests/runners/vitest/shared/matchers.mts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import {
  testData,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";

interface Destination {
  readonly grimoireId: GrimoireId;
  readonly id: PassageId;
}

async function newGrimoirePassages(owner: User): Promise<{
  readonly tasks: Destination;
}> {
  const grimoire = await testData(owner).grimoire("Garden");
  const { tasks } = await startingPassages(owner.id, grimoire.id);
  return { tasks: { id: tasks.id, grimoireId: grimoire.id } };
}

function addMonthly(
  actor: User,
  passage: Destination,
  text: string,
): ReturnType<typeof writeAndReadPassage> {
  return writeAndReadPassage(actor.id, passage.grimoireId, passage.id, {
    kind: "add",
    cadence: "monthly",
    text,
  });
}

describe("adding a recurring task from Home", () => {
  test("the first recurring task expires another member's Home streak read", async () => {
    const owner = await testUser();
    const member = await testUser();
    const { tasks } = await newGrimoirePassages(owner);
    await addMember(owner, tasks.grimoireId, member);

    await expect(
      doesWriteExpireRead(
        () => readStreakGrimoires(owner.id),
        () => addMonthly(member, tasks, "Prune the roses"),
      ),
    ).resolves.toBe(true);

    const [streak] = await readStreakGrimoires(owner.id);

    expect(streak?.tasks).toStrictEqual([
      matching.objectContaining({
        text: "Prune the roses",
        cadence: "monthly",
        done: false,
      }),
    ]);
  });

  test("an add at the end records the cadence, experience and Undo in one passage change", async () => {
    const owner = await testUser();
    const { tasks } = await newGrimoirePassages(owner);
    const before = await writeAndReadPassage(
      owner.id,
      tasks.grimoireId,
      tasks.id,
      {
        kind: "add",
        text: "Buy gloves",
      },
    );
    const experience = await readExperience(owner.id);

    const added = await addMonthly(owner, tasks, "  Prune the roses  ");
    const version = added.passage?.version;
    requireTestCondition(
      version !== undefined && before.passage !== undefined,
      "The passage changes did not save",
    );

    expect(version).toBe(before.passage.version + 1);
    expect(
      added.passage?.tasks.map(({ text, recurring, cadence }) => ({
        text,
        recurring,
        cadence,
      })),
    ).toStrictEqual([
      { text: "Buy gloves", recurring: false, cadence: "daily" },
      { text: "Prune the roses", recurring: true, cadence: "monthly" },
    ]);
    expect((await readExperience(owner.id)).experience).toBe(
      experience.experience + 1,
    );

    const undone = await writeAndReadPassage(
      owner.id,
      tasks.grimoireId,
      tasks.id,
      {
        kind: "undo",
        version,
      },
    );

    expect(undone.passage?.tasks.map(({ text }) => text)).toStrictEqual([
      "Buy gloves",
    ]);
  });

  test("adding a recurring task to a deleted grimoire is refused", async () => {
    const owner = await testUser();
    const { tasks } = await newGrimoirePassages(owner);
    await changeGrimoireStatus(owner.id, tasks.grimoireId, "deleted");

    await expect(
      addMonthly(owner, tasks, "Prune the roses"),
    ).resolves.toStrictEqual({ kind: "inactive" });
  });

  test("the default ignores other people's adds and falls back when the user's newest passage is unavailable", async () => {
    const owner = await testUser();
    const member = await testUser();
    const first = (await newGrimoirePassages(member)).tasks;
    const latest = (await newGrimoirePassages(member)).tasks;
    const shared = (await newGrimoirePassages(owner)).tasks;
    await addMember(owner, shared.grimoireId, member);
    await addMonthly(member, shared, "Pot the herbs");
    await addMonthly(member, latest, "Prune the roses");
    await addMonthly(owner, shared, "Check the trellis");

    expect((await readStreakTaskPassages(member.id)).defaultId).toBe(latest.id);

    await changeGrimoireStatus(member.id, latest.grimoireId, "deleted");

    expect((await readStreakTaskPassages(member.id)).defaultId).toBe(first.id);
  });
});
