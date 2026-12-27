import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  savedPassage,
  testData,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { saveQuickAddAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { ownerWithGrimoire } from "./quick-add-test-kit.ts";

const AFTER_TWO_ADDS = 3;

describe("tasks that Quick Add checks off or repeats", () => {
  test("a task added checked off goes first and counts as checked off, and Undo unchecks it", async () => {
    const { owner, grimoire, passageId } = await ownerWithGrimoire("Pottery");
    const counts = await savedPassage(owner.id, grimoire.id, {
      name: "Counts",
      type: "tally",
    });
    await testData(owner).task(grimoire, "Buy glaze");

    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId,
        text: "Wedge the clay",
        checkedOff: true,
      }),
    ).resolves.toStrictEqual(
      savedWithHistory(grimoire.id, passageId, AFTER_TWO_ADDS),
    );
    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId: counts.id,
        text: "Glazed pots",
        checkedOff: true,
      }),
    ).resolves.toStrictEqual(savedWithHistory(grimoire.id, counts.id, 1));

    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([
      { text: "Wedge the clay", taskNumber: 2, checkedOff: true },
      { text: "Buy glaze", taskNumber: 1, checkedOff: false },
    ]);
    await expect(
      readTasksNow(owner.id, grimoire.id, counts.id),
    ).resolves.toMatchObject([
      {
        text: "Glazed pots",
        taskNumber: null,
        checkedOff: false,
        createdAt: expect.any(Date),
      },
    ]);
    expect((await readExperience(owner.id)).counts).toStrictEqual({
      ...NO_EVENTS,
      adding: 3,
      "checking-off": 1,
    });

    await expect(
      writeAndReadPassage(owner.id, grimoire.id, passageId, {
        kind: "undo",
        version: AFTER_TWO_ADDS,
      }),
    ).resolves.toMatchObject({
      kind: "saved",
      passage: {
        tasks: [
          { text: "Wedge the clay", checkedOff: false },
          { text: "Buy glaze" },
        ],
      },
    });
    expect((await readExperience(owner.id)).counts).toStrictEqual({
      ...NO_EVENTS,
      adding: 3,
    });
  });

  test("a repeating task can be added checked off, in a passage or a new one", async () => {
    const { owner, grimoire, passageId } = await ownerWithGrimoire("Pottery");
    const request = {
      grimoireId: grimoire.id,
      text: "Sweep the studio",
      cadence: "weekly",
      checkedOff: true,
    };
    const task = {
      text: "Sweep the studio",
      recurring: true,
      cadence: "weekly",
      checkedOff: true,
    };

    await expect(
      saveQuickAddAction({ ...request, passageId }),
    ).resolves.toStrictEqual(savedWithHistory(grimoire.id, passageId, 2));
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([task]);
    await expect(
      getDb()
        .select({ cadence: events.checkOffCadence })
        .from(events)
        .where(
          and(eq(events.userId, owner.id), eq(events.event, "checking-off")),
        ),
    ).resolves.toStrictEqual([{ cadence: "weekly" }]);

    const saved = await saveQuickAddAction({
      ...request,
      newPassage: "Studio",
    });
    requireTestCondition(
      saved.kind === "saved" && saved.newPassage !== undefined,
      "No passage was made",
    );

    await expect(
      readTasksNow(owner.id, grimoire.id, saved.newPassage.id),
    ).resolves.toMatchObject([task]);

    await writeAndReadPassage(owner.id, grimoire.id, passageId, {
      kind: "undo",
      version: 2,
    });

    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([{ ...task, checkedOff: false }]);
  });

  test("a repeating task is refused in a tally passage", async () => {
    const { owner, grimoire } = await ownerWithGrimoire("Pottery");
    const counts = await savedPassage(owner.id, grimoire.id, {
      name: "Counts",
      type: "tally",
    });

    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId: counts.id,
        text: "Glazed pots",
        cadence: "daily",
      }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(
      readTasksNow(owner.id, grimoire.id, counts.id),
    ).resolves.toStrictEqual([]);
  });
});
