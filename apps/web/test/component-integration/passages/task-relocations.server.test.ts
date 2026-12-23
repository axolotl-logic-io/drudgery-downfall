import { describe, expect, test } from "vitest";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { checkOffAt } from "../../support/test-database/check-off-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  checkedNumbers,
  counts,
  itemsOf,
  saved,
} from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

const YESTERDAY = 86_400_000;

describe("a task that moves to another quest", () => {
  test("becomes a tally there, and a task again with the next number, with its totals", async () => {
    const {
      owner,
      origin,
      destination,
      tasks: list,
      incoming,
      task,
    } = await twoGrimoires("daily");
    const { list: tallies, tally } = await counts(owner.id, destination.id);
    await testData(owner).task(destination, "Review flashcards");
    const now = new Date();
    await checkOffAt(
      owner,
      origin,
      { id: task.id, number: 1 },
      { at: new Date(now.getTime() - YESTERDAY), timeZone: "UTC" },
      { at: now, timeZone: "UTC" },
    );

    await expect(
      writePassageContents(owner.id, origin.id, list.id, {
        kind: "move",
        id: task.id,
        destination: tallies.id,
        destinationGrimoire: destination.id,
      }),
    ).resolves.toMatchObject({ result: "saved" });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    const [, arrived] = await itemsOf(tallies);

    expect(arrived).toMatchObject({
      id: task.id,
      questId: destination.id,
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
        destination: list.id,
        destinationGrimoire: origin.id,
      }),
    ).resolves.toMatchObject({ result: "saved" });
    await expect(itemsOf(list)).resolves.toMatchObject([
      { id: task.id, questId: origin.id, taskNumber: 2, checkedOff: false },
    ]);

    // A tally's totals go with it too.
    requireTestCondition(
      (await itemsOf(tallies))[0]?.id === tally,
      "The tally stayed",
    );
    const [item] = await itemsOf(tallies);
    requireTestCondition(item !== undefined, "The tally stayed");
    await expect(
      writePassageContents(owner.id, destination.id, tallies.id, {
        kind: "move",
        id: task.id,
        destination: incoming.id,
      }),
    ).resolves.toStrictEqual({ result: "missing" });
  });

  test("gives up its number and check-off when it becomes a tally in its own quest", async () => {
    const { owner, origin, tasks: list, task } = await twoGrimoires("daily");
    const { list: tallies } = await counts(owner.id, origin.id);
    await writePassageContents(owner.id, origin.id, list.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });

    await writePassageContents(owner.id, origin.id, list.id, {
      kind: "move",
      id: task.id,
      destination: tallies.id,
    });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual([]);
    await expect(itemsOf(tallies)).resolves.toMatchObject([
      { text: "Words learned" },
      { id: task.id, taskNumber: null, checkedOff: false, movedAt: null },
    ]);
  });

  test("keeps its number and check-off in another Tasks passage of its quest", async () => {
    const { owner, origin, tasks: list, task } = await twoGrimoires("daily");
    const plans = saved(
      await savePassage(owner.id, origin.id, { name: "Plans", type: "task" }),
    );
    await writePassageContents(owner.id, origin.id, list.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });

    await writePassageContents(owner.id, origin.id, list.id, {
      kind: "move",
      id: task.id,
      destination: plans.id,
    });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    await expect(itemsOf(plans)).resolves.toMatchObject([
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
    const { owner, origin, tasks: list, task } = await twoGrimoires();
    const essay = saved(
      await savePassage(owner.id, origin.id, { name: "Draft", type: "essay" }),
    );

    await expect(
      writePassageContents(owner.id, origin.id, list.id, {
        kind: "move",
        id: task.id,
        destination: list.id,
      }),
    ).resolves.toStrictEqual({ result: "unchanged" });
    await expect(
      writePassageContents(owner.id, origin.id, list.id, {
        kind: "move",
        id: task.id,
        destination: essay.id,
      }),
    ).resolves.toStrictEqual({ result: "missing" });
    await expect(itemsOf(list)).resolves.toMatchObject([{ id: task.id }]);
  });
});
