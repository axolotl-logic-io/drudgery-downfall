// Undo and Redo of check-offs, and of changes that wait for another write.
import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { tasks as taskRows } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  inTurn,
  lockAccount,
  lockGrimoire,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { readTasksNow } from "../../support/test-database/page-reads-test-kit.ts";
import {
  checkedByMember,
  checkOffsIn,
  fromPassage,
  type SharedTask,
  sharedTask,
} from "./check-off-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

// Changes the shared task as its member, and answers the version saved.
async function savedVersion(
  { owner, grimoire, passageId }: SharedTask,
  body: Parameters<typeof writePassageContents>[3],
): Promise<number> {
  const written = await writePassageContents(
    owner.id,
    grimoire.id,
    passageId,
    body,
  );
  requireTestCondition(written.kind === "saved", "The change was refused");
  return written.version;
}

describe("undoing a check-off's change", () => {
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

    await savedVersion(shared, { kind: "undo", version: written.version });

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

    await savedVersion(shared, { kind: "undo", version: unchecked });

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

  test.each([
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
