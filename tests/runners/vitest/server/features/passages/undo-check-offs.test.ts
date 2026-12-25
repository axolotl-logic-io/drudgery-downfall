import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  inTurn,
  lockGrimoire,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  checkedByMember,
  checkOffsIn,
  type SharedTask,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { tasks as taskRows } from "@/server/shared/db/tables/passages.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

// Undoes the change of the version as the grimoire's owner.
async function undo(
  { owner, grimoire, passageId }: SharedTask,
  version: number,
): Promise<void> {
  const written = await writePassageContents(owner.id, grimoire.id, passageId, {
    kind: "undo",
    version,
  });
  requireTestCondition(written.kind === "saved", "The Undo was refused");
}

describe("undoing a check-off's change", () => {
  test("takes back the healing of the others in the grimoire, or gives it again", async () => {
    const shared = await sharedTask();
    const { owner, member, grimoire } = shared;
    const healing = [{ by: member.id, healed: owner.id }];

    const checked = await checkedByMember(shared, true);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual(healing);

    await undo(shared, checked);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([]);

    await checkedByMember(shared, true);
    const unchecked = await checkedByMember(shared, false);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([]);

    await undo(shared, unchecked);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual(healing);
  });

  test("keeps the text edited since, and takes back its author's experience", async () => {
    const shared = await sharedTask();
    const { owner, member, grimoire, passageId, stretch } = shared;
    async function checkOffCount({ id }: User): Promise<number> {
      return (await readExperience(id)).counts["checking-off"];
    }
    const checked = await checkedByMember(shared, true);
    await writePassageContents(owner.id, grimoire.id, passageId, {
      kind: "edit",
      id: stretch.id,
      text: "Stretch slowly",
    });

    await undo(shared, checked);

    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([
      { id: stretch.id, text: "Stretch slowly", checkedOff: false },
    ]);
    await expect(checkOffCount(member)).resolves.toBe(0);
  });

  test("gives a check-off back once the grimoire it was earned in is deleted", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires("daily");
    const check = { kind: "check", id: task.id } as const;
    await writePassageContents(owner.id, origin.id, tasks.id, {
      ...check,
      checkedOff: true,
    });
    await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "move",
      id: task.id,
      destination: incoming.id,
      destinationGrimoire: destination.id,
    });
    const unchecked = await writePassageContents(
      owner.id,
      destination.id,
      incoming.id,
      { ...check, checkedOff: false },
    );
    requireTestCondition(unchecked.kind === "saved", "It stayed checked");
    await getDb().delete(grimoires).where(eq(grimoires.id, origin.id));

    await expect(
      writePassageContents(owner.id, destination.id, incoming.id, {
        kind: "undo",
        version: unchecked.version,
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    await expect(
      getDb()
        .select({
          grimoireId: events.grimoireId,
          earned: events.earnedGrimoireId,
        })
        .from(events)
        .where(
          and(eq(events.userId, owner.id), eq(events.event, "checking-off")),
        ),
    ).resolves.toStrictEqual([{ grimoireId: destination.id, earned: null }]);
  });

  test("is refused once the task is checked off again", async () => {
    const shared = await sharedTask();
    await checkedByMember(shared, true);
    const unchecked = await checkedByMember(shared, false);
    await checkedByMember(shared, true);

    await expect(
      writePassageContents(
        shared.owner.id,
        shared.grimoire.id,
        shared.passageId,
        {
          kind: "undo",
          version: unchecked,
        },
      ),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(checkOffsIn(shared.grimoire)).resolves.toHaveLength(1);
  });

  test("is refused for a repeating task once its period has passed", async () => {
    const shared = await sharedTask();
    const checked = await checkedByMember(shared, true);
    await getDb()
      .update(taskRows)
      .set({ checkedOffOn: "2020-01-01" })
      .where(eq(taskRows.id, shared.stretch.id));

    await expect(
      writePassageContents(
        shared.owner.id,
        shared.grimoire.id,
        shared.passageId,
        {
          kind: "undo",
          version: checked,
        },
      ),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(checkOffsIn(shared.grimoire)).resolves.toHaveLength(1);
  });
});

describe("an Undo that waits", () => {
  test("for another Undo of the same change is refused, and changes nothing", async () => {
    const shared = await sharedTask();
    const { owner, member, grimoire, passageId } = shared;
    await checkedByMember(shared, true);
    const unchecked = await checkedByMember(shared, false);
    const change = { kind: "undo", version: unchecked } as const;

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, grimoire.id),
        () => writePassageContents(owner.id, grimoire.id, passageId, change),
        () => writePassageContents(member.id, grimoire.id, passageId, change),
      ),
    ).resolves.toStrictEqual([
      {
        status: "fulfilled",
        value: { kind: "saved", version: unchecked + 1 },
      },
      { status: "fulfilled", value: { kind: "unchanged" } },
    ]);
    await expect(checkOffsIn(grimoire)).resolves.toHaveLength(1);
  });
});
