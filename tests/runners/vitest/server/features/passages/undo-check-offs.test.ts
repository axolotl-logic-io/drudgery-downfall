import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  inTurn,
  lockAccount,
  lockGrimoire,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  checkedByMember,
  checkOffsIn,
  fromPassage,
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
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { tasks as taskRows } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

// Reverses the change of the version as the grimoire's owner, and answers the
// next one.
async function reverse(
  { owner, grimoire, passageId }: SharedTask,
  kind: "undo" | "redo",
  version: number,
): Promise<number> {
  const written = await writePassageContents(owner.id, grimoire.id, passageId, {
    kind,
    version,
  });
  requireTestCondition(written.kind === "saved", `The ${kind} was refused`);
  return written.version;
}

describe("undoing a check-off's change", () => {
  test("takes back the healing of the others in the grimoire, and Redo gives it again", async () => {
    const shared = await sharedTask();
    const { owner, member, grimoire } = shared;
    const healing = [{ by: member.id, healed: owner.id }];

    const checked = await checkedByMember(shared, true);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual(healing);

    const undone = await reverse(shared, "undo", checked);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([]);

    await reverse(shared, "redo", undone);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual(healing);

    const unchecked = await checkedByMember(shared, false);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([]);

    const restored = await reverse(shared, "undo", unchecked);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual(healing);

    await reverse(shared, "redo", restored);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([]);
  });

  // An older change saved the newest check-off on both of its sides.
  test("takes back and gives the healing of a change saved with an earlier check-off", async () => {
    const shared = await sharedTask();
    const { owner, member, grimoire, passageId } = shared;
    const checked = await checkedByMember(shared, true);
    await getDb()
      .update(passageChanges)
      .set({
        inverse: sql`${passageChanges.inverse} || jsonb_build_object(
          'checkOff',
          ${passageChanges.inverse} -> 'checkOffAfter'
            || jsonb_build_object('id', gen_random_uuid())
        )`,
      })
      .where(
        and(
          eq(passageChanges.passageId, passageId),
          eq(passageChanges.version, checked),
        ),
      );

    const undone = await reverse(shared, "undo", checked);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([]);

    await reverse(shared, "redo", undone);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([
      { by: member.id, healed: owner.id },
    ]);
  });

  test("keeps the text edited since, and takes back and gives its author's experience", async () => {
    const shared = await sharedTask();
    const { owner, member, grimoire, passageId, task } = shared;
    async function checkOffCount({ id }: User): Promise<number> {
      return (await readExperience(id)).counts["checking-off"];
    }
    const checked = await checkedByMember(shared, true);
    await writePassageContents(owner.id, grimoire.id, passageId, {
      kind: "edit",
      id: task.id,
      text: "Stretch slowly",
    });

    const undone = await reverse(shared, "undo", checked);

    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([
      { id: task.id, text: "Stretch slowly", checkedOff: false },
    ]);
    await expect(checkOffCount(member)).resolves.toBe(0);

    await reverse(shared, "redo", undone);

    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([
      { id: task.id, text: "Stretch slowly", checkedOff: true },
    ]);
    await expect(checkOffCount(member)).resolves.toBe(1);
    await expect(checkOffCount(owner)).resolves.toBe(0);
  });

  test("gives an unchecked task its check-off back without the people who deleted their accounts", async () => {
    const shared = await sharedTask();
    const { owner, member, grimoire } = shared;
    await fromPassage(owner, shared, true);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([
      { by: owner.id, healed: member.id },
    ]);

    const written = await fromPassage(owner, shared, false);
    requireTestCondition("version" in written, "The uncheck was not saved");
    await getDb().delete(users).where(eq(users.id, member.id));

    await reverse(shared, "undo", written.version);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([
      { by: owner.id, healed: null },
    ]);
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

  test("checks the task again without a check-off once its author's account is deleted", async () => {
    const shared = await sharedTask();
    const { owner, member, grimoire, passageId, task } = shared;
    await checkedByMember(shared, true);
    const unchecked = await checkedByMember(shared, false);
    await getDb().delete(users).where(eq(users.id, member.id));

    await reverse(shared, "undo", unchecked);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([]);
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([{ id: task.id, checkedOff: true }]);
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
      .where(eq(taskRows.id, shared.task.id));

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
    const undo = { kind: "undo", version: unchecked } as const;

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, grimoire.id),
        () => writePassageContents(owner.id, grimoire.id, passageId, undo),
        () => writePassageContents(member.id, grimoire.id, passageId, undo),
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

  test.for([
    { who: "the check-off's author", by: "member" },
    { who: "a person it healed", by: "owner" },
  ] as const)(
    "for $who to delete their account goes on without them",
    async ({ by }) => {
      const shared = await sharedTask();
      const { owner, member, grimoire, passageId, task } = shared;
      await fromPassage(shared[by], shared, true);
      const unchecked = await fromPassage(shared[by], shared, false);
      requireTestCondition("version" in unchecked, "It was not unchecked");

      await expect(
        writeWhileHeld(
          async (tx, startWrites) => {
            await lockAccount(tx, member.id);
            await startWrites();
            // The Undo waits for the account, and holds nothing after it.
            await lockGrimoire(tx, grimoire.id, { noWait: true });
            await tx.delete(users).where(eq(users.id, member.id));
          },
          () =>
            writePassageContents(owner.id, grimoire.id, passageId, {
              kind: "undo",
              version: unchecked.version,
            }),
        ),
      ).resolves.toMatchObject([{ value: { kind: "saved" } }]);

      const left = { member: [], owner: [{ by: owner.id, healed: null }] };

      await expect(checkOffsIn(grimoire)).resolves.toStrictEqual(left[by]);
      await expect(
        readTasksNow(owner.id, grimoire.id, passageId),
      ).resolves.toMatchObject([{ id: task.id, checkedOff: true }]);
    },
  );
});
