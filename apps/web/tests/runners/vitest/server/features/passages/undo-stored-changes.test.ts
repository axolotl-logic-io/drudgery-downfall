// Undo and Redo of changes that another release stored
// (stored-changes-test-kit.ts).
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { getDb } from "@/server/shared/db/client.ts";
import { events, sharedHealing } from "@/server/shared/db/tables/events.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import {
  type StoredTask,
  storedChangesKit,
} from "./stored-changes-test-kit.ts";

const REPEATING_SINCE = "2026-11-03T09:00:00.456Z";
const GAINED = "2026-11-04T10:00:00.789Z";
const RECORDED = "2026-11-05T11:00:00.012Z";

// A task that repeats weekly.
function weekly(task: StoredTask): StoredTask {
  return {
    ...task,
    recurring: true,
    cadence: "weekly",
    recurringSince: REPEATING_SINCE,
  };
}

function checkedOff(task: StoredTask): StoredTask {
  return { ...task, checkedOff: true, checkedOffOn: "2026-11-05" };
}

describe("a change that another release stored", () => {
  test("is undone and redone when it added a task", async () => {
    const { storedTask, putTasks, savedTasks, reverseStored } =
      await storedChangesKit();
    const mix = weekly(storedTask(0, "Mix"));
    await putTasks(mix);

    await expect(
      reverseStored("undo", { kind: "add", after: mix }),
    ).resolves.toStrictEqual({ kind: "add", redo: true, before: mix });
    await expect(savedTasks()).resolves.toStrictEqual([]);

    const again = await storedChangesKit();
    const proof = weekly(again.storedTask(0, "Proof"));

    await expect(
      again.reverseStored("redo", { kind: "add", redo: true, before: proof }),
    ).resolves.toStrictEqual({ kind: "add", after: proof });
    await expect(again.savedTasks()).resolves.toStrictEqual([proof]);
  });

  test("is undone and redone when it removed a task", async () => {
    const { storedTask, putTasks, savedTasks, reverseStored } =
      await storedChangesKit();
    const mix = storedTask(0, "Mix");
    const bake = storedTask(1, "Bake");
    await putTasks({ ...bake, position: 0 });

    await expect(
      reverseStored("undo", {
        kind: "remove",
        before: mix,
        neighbour: bake.id,
      }),
    ).resolves.toStrictEqual({ kind: "remove", redo: true, after: mix });
    await expect(savedTasks()).resolves.toStrictEqual([mix, bake]);

    const again = await storedChangesKit();
    const proof = again.storedTask(0, "Proof");
    const cool = again.storedTask(1, "Cool");
    await again.putTasks(proof, cool);

    await expect(
      again.reverseStored("redo", { kind: "remove", redo: true, after: proof }),
    ).resolves.toStrictEqual({
      kind: "remove",
      before: proof,
      neighbour: cool.id,
    });
    await expect(again.savedTasks()).resolves.toStrictEqual([cool]);
  });

  test.for([
    { kind: "undo", stored: {}, left: { redo: true } },
    { kind: "redo", stored: { redo: true }, left: {} },
  ] as const)(
    "takes $kind when it edited a task",
    async ({ kind, stored, left }) => {
      const { storedTask, putTasks, savedTasks, reverseStored } =
        await storedChangesKit();
      const before = storedTask(0, "Mix");
      const after = weekly({ ...before, text: "Knead" });
      await putTasks(after);

      await expect(
        reverseStored(kind, { kind: "edit", ...stored, before, after }),
      ).resolves.toStrictEqual({
        kind: "edit",
        ...left,
        before: after,
        after: before,
      });
      await expect(savedTasks()).resolves.toStrictEqual([before]);
    },
  );

  test("is undone and redone when it split a task", async () => {
    const { storedTask, putTasks, savedTasks, reverseStored } =
      await storedChangesKit();
    const before = storedTask(0, "Weigh, sift and stir");
    const after = { ...before, text: "Weigh" };
    const added = [storedTask(1, "Sift"), storedTask(2, "Stir")];
    await putTasks(after, ...added);

    await expect(
      reverseStored("undo", { kind: "split", before, after, added }),
    ).resolves.toStrictEqual({
      kind: "split",
      redo: true,
      before: after,
      after: before,
      added,
    });
    await expect(savedTasks()).resolves.toStrictEqual([before]);

    const again = await storedChangesKit();
    const whole = again.storedTask(0, "Weigh and sift");
    const first = { ...whole, text: "Weigh" };
    const rest = [again.storedTask(1, "Sift")];
    await again.putTasks(whole);

    await expect(
      again.reverseStored("redo", {
        kind: "split",
        redo: true,
        before: first,
        after: whole,
        added: rest,
      }),
    ).resolves.toStrictEqual({
      kind: "split",
      before: whole,
      after: first,
      added: rest,
    });
    await expect(again.savedTasks()).resolves.toStrictEqual([first, ...rest]);
  });

  test("takes back the check-off it gave", async () => {
    const { owner, grimoire, ...kit } = await storedChangesKit();
    const before = kit.storedTask(0, "Mix");
    const after = checkedOff(before);
    await kit.putTasks(after);
    const checkOff = {
      id: crypto.randomUUID(),
      userId: owner.id,
      questId: grimoire.id,
      event: "checking-off",
      source: "1",
      gainedAt: GAINED,
      recordedAt: RECORDED,
      checkOffCadence: null,
      earnedQuestId: null,
      earnedSource: null,
      checkOffDay: null,
      recipients: [],
    };
    await getDb().insert(events).values({
      id: checkOff.id,
      userId: owner.id,
      grimoireId: grimoire.id,
      event: "checking-off",
      source: "1",
    });

    await expect(
      kit.reverseStored("undo", {
        kind: "check",
        before,
        after,
        checkOffAfter: checkOff,
      }),
    ).resolves.toStrictEqual({
      kind: "check",
      redo: true,
      before: after,
      after: before,
      checkOff,
    });
    await expect(kit.savedTasks()).resolves.toStrictEqual([before]);
    await expect(
      getDb().select().from(events).where(eq(events.id, checkOff.id)),
    ).resolves.toStrictEqual([]);
  });

  test.for([
    { kind: "undo", stored: {}, left: { redo: true } },
    { kind: "redo", stored: { redo: true }, left: {} },
  ] as const)(
    "gives back the check-off it took with $kind, with where it was earned and whom it healed",
    async ({ kind, stored, left }) => {
      const { owner, member, grimoire, ...kit } = await storedChangesKit();
      const earnedIn = await testData(owner).grimoire("Bakery");
      const after = weekly(kit.storedTask(0, "Mix"));
      const before = checkedOff(after);
      await kit.putTasks(after);
      const checkOff = {
        id: crypto.randomUUID(),
        userId: owner.id,
        questId: grimoire.id,
        event: "checking-off",
        source: "1",
        gainedAt: GAINED,
        recordedAt: RECORDED,
        checkOffCadence: "weekly",
        earnedQuestId: earnedIn.id,
        earnedSource: "7",
        checkOffDay: "2026-11-04",
        recipients: [member.id],
      };

      await expect(
        kit.reverseStored(kind, {
          kind: "check",
          ...stored,
          before,
          after,
          checkOff,
        }),
      ).resolves.toStrictEqual({
        kind: "check",
        ...left,
        before: after,
        after: before,
        checkOffAfter: checkOff,
      });
      await expect(kit.savedTasks()).resolves.toStrictEqual([before]);
      await expect(
        getDb()
          .select({
            by: events.userId,
            in: events.grimoireId,
            source: events.source,
            gainedAt: events.gainedAt,
            recordedAt: events.recordedAt,
            cadence: events.checkOffCadence,
            earnedIn: events.earnedGrimoireId,
            earnedSource: events.earnedSource,
            day: events.checkOffDay,
            healed: sharedHealing.userId,
          })
          .from(events)
          .innerJoin(sharedHealing, eq(sharedHealing.eventId, events.id))
          .where(eq(events.id, checkOff.id)),
      ).resolves.toStrictEqual([
        {
          by: owner.id,
          in: grimoire.id,
          source: "1",
          gainedAt: new Date(GAINED),
          recordedAt: new Date(RECORDED),
          cadence: "weekly",
          earnedIn: earnedIn.id,
          earnedSource: "7",
          day: "2026-11-04",
          healed: member.id,
        },
      ]);
    },
  );

  // Changes saved before these kinds lost their Undo still have one stored.
  test.for(["recurring", "move", "place"])(
    "can no longer be undone when its kind is %s",
    async (kind) => {
      const { storedTask, putTasks, savedTasks, reverseStored } =
        await storedChangesKit();
      const before = storedTask(0, "Mix");
      const after = { ...before, text: "Knead" };
      await putTasks(after);

      await expect(
        reverseStored("undo", { kind, before, after }),
      ).rejects.toThrow("The change was refused");
      await expect(savedTasks()).resolves.toStrictEqual([after]);
    },
  );
});
