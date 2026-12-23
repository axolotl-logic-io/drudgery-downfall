import { describe, expect, test } from "vitest";
import { MS_PER_DAY } from "@/constants/shared/time.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { checkOffAt } from "../../support/test-database/check-off-test-kit.ts";
import {
  savedPassage,
  testData,
} from "../../support/test-database/data-test-kit.ts";
import { checkedNumbers, counts, tasksOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

describe("a task that moves to another grimoire", () => {
  test("becomes a tally there, and a task again with the next number, with its totals", async () => {
    const {
      owner,
      origin,
      destination,
      tasks: passage,
      incoming,
      task,
    } = await twoGrimoires("daily");
    const { passage: tallies, tally } = await counts(owner.id, destination.id);
    await testData(owner).task(destination, "Review flashcards");
    const now = new Date();
    await checkOffAt(
      owner,
      origin,
      { id: task.id, number: 1 },
      { at: new Date(now.getTime() - MS_PER_DAY), timeZone: "UTC" },
      { at: now, timeZone: "UTC" },
    );

    await expect(
      writePassageContents(owner.id, origin.id, passage.id, {
        kind: "move",
        id: task.id,
        destination: tallies.id,
        destinationGrimoire: destination.id,
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    const [, arrived] = await tasksOf(tallies);

    expect(arrived).toMatchObject({
      id: task.id,
      grimoireId: destination.id,
      taskNumber: null,
      checkedOff: false,
      checkedOffOn: null,
      recurring: false,
    });
    expect(arrived?.movedAt).toBeInstanceOf(Date);

    await expect(
      writePassageContents(owner.id, destination.id, tallies.id, {
        kind: "move",
        id: task.id,
        destination: passage.id,
        destinationGrimoire: origin.id,
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(tasksOf(passage)).resolves.toMatchObject([
      { id: task.id, grimoireId: origin.id, taskNumber: 2, checkedOff: false },
    ]);

    // A tally's totals go with it too.
    requireTestCondition(
      (await tasksOf(tallies))[0]?.id === tally,
      "The tally stayed",
    );
    const [counted] = await tasksOf(tallies);
    requireTestCondition(counted !== undefined, "The tally stayed");
    await expect(
      writePassageContents(owner.id, destination.id, tallies.id, {
        kind: "move",
        id: task.id,
        destination: incoming.id,
      }),
    ).resolves.toStrictEqual({ kind: "missing" });
  });

  test("gives up its number and check-off when it becomes a tally in its own grimoire", async () => {
    const { owner, origin, tasks: passage, task } = await twoGrimoires("daily");
    const { passage: tallies } = await counts(owner.id, origin.id);
    await writePassageContents(owner.id, origin.id, passage.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });

    await writePassageContents(owner.id, origin.id, passage.id, {
      kind: "move",
      id: task.id,
      destination: tallies.id,
    });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual([]);
    await expect(tasksOf(tallies)).resolves.toMatchObject([
      { text: "Words learned" },
      { id: task.id, taskNumber: null, checkedOff: false, movedAt: null },
    ]);
  });

  test("keeps its number and check-off in another Tasks passage of its grimoire", async () => {
    const { owner, origin, tasks: passage, task } = await twoGrimoires("daily");
    const plans = await savedPassage(owner.id, origin.id, {
      name: "Plans",
      type: "task",
    });
    await writePassageContents(owner.id, origin.id, passage.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });

    await writePassageContents(owner.id, origin.id, passage.id, {
      kind: "move",
      id: task.id,
      destination: plans.id,
    });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    await expect(tasksOf(plans)).resolves.toMatchObject([
      {
        id: task.id,
        taskNumber: 1,
        checkedOff: true,
        recurring: true,
        movedAt: null,
      },
    ]);
  });

  test("stays where it is when it is sent to its own passage or to an essay", async () => {
    const { owner, origin, tasks: passage, task } = await twoGrimoires();
    const essay = await savedPassage(owner.id, origin.id, {
      name: "Draft",
      type: "essay",
    });

    await expect(
      writePassageContents(owner.id, origin.id, passage.id, {
        kind: "move",
        id: task.id,
        destination: passage.id,
      }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      writePassageContents(owner.id, origin.id, passage.id, {
        kind: "move",
        id: task.id,
        destination: essay.id,
      }),
    ).resolves.toStrictEqual({ kind: "missing" });
    await expect(tasksOf(passage)).resolves.toMatchObject([{ id: task.id }]);
  });
});
