import { describe, expect, test } from "vitest";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { sampleTaskId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

describe("refused changes to tasks", () => {
  test("a refused change refreshes the page unless only its text was wrong", async () => {
    const owner = await testUser();
    const grimoire = await testData(owner).grimoire();
    const task = await testData(owner).task(grimoire, "Buy flour");
    const { tasks } = await startingPassages(owner.id, grimoire.id);
    const passageId = tasks.id;

    function doesRefusalExpireRead(
      change: TaskChange,
      refusal: Exclude<
        Awaited<ReturnType<typeof writePassageContents>>,
        { kind: "saved" }
      >,
    ): Promise<boolean> {
      return doesWriteExpireRead(
        () => readTasksNow(owner.id, grimoire.id, passageId),
        async () => {
          await expect(
            writePassageContents(owner.id, grimoire.id, passageId, change),
          ).resolves.toStrictEqual(refusal);
        },
      );
    }

    await expect(
      doesRefusalExpireRead(
        { kind: "edit", id: task.id, text: "" },
        { kind: "invalid-text" },
      ),
    ).resolves.toBe(false);
    await expect(
      doesRefusalExpireRead(
        { kind: "split", id: task.id, texts: ["Buy yeast", "buy YEAST "] },
        { kind: "equal-parts" },
      ),
    ).resolves.toBe(false);
    await expect(
      doesRefusalExpireRead(
        { kind: "check", id: task.id, checkedOff: false },
        { kind: "unchanged" },
      ),
    ).resolves.toBe(true);
    await expect(
      doesRefusalExpireRead(
        { kind: "add", text: " BUY flour", cadence: "daily" },
        { kind: "duplicate", text: "Buy flour", checkedOff: false },
      ),
    ).resolves.toBe(true);
    await expect(
      doesRefusalExpireRead(
        { kind: "remove", id: sampleTaskId() },
        { kind: "missing" },
      ),
    ).resolves.toBe(true);
  });
});
