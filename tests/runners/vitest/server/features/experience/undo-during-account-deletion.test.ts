import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  lockAccount,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { writeAndReadPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { users } from "@/server/shared/db/tables/users.ts";

describe("an undo that races with an account deletion", () => {
  test.for([
    {
      role: "owner",
      undoRole: "member",
      result: "finds no passage",
      expected: { kind: "missing" },
    },
    {
      role: "member",
      undoRole: "owner",
      result: "checks the task off",
      expected: {
        kind: "saved",
        passage: { tasks: [{ checkedOff: true }] },
      },
    },
  ] as const)(
    "$result once the $role who checked it off is gone",
    async ({ role, undoRole, expected }) => {
      const { owner, member, grimoire } = await sharedGrimoire();
      const { tasks: passage } = await startingPassages(owner.id, grimoire.id);
      const added = await writeAndReadPassage(
        owner.id,
        grimoire.id,
        passage.id,
        {
          kind: "add",
          text: "Mix the glaze",
        },
      );
      const task = added.passage?.tasks[0];
      requireTestCondition(task !== undefined, "Missing task");
      const grimoireActors = { owner, member };
      const { [role]: earner, [undoRole]: undoer } = grimoireActors;
      await writeAndReadPassage(earner.id, grimoire.id, passage.id, {
        kind: "check",
        id: task.id,
        checkedOff: true,
      });
      const unchecked = await writeAndReadPassage(
        undoer.id,
        grimoire.id,
        passage.id,
        {
          kind: "check",
          id: task.id,
          checkedOff: false,
        },
      );
      const version = unchecked.passage?.version;
      requireTestCondition(version !== undefined, "Missing version to undo");

      await expect(
        writeWhileHeld(
          async (tx, startWrites) => {
            await lockAccount(tx, earner.id);
            await startWrites();
            await tx.delete(users).where(eq(users.id, earner.id));
          },
          () =>
            writeAndReadPassage(undoer.id, grimoire.id, passage.id, {
              kind: "undo",
              version,
            }),
        ),
      ).resolves.toMatchObject([{ status: "fulfilled", value: expected }]);
      expect((await readExperience(earner.id)).experience).toBe(0);
      expect((await readExperience(undoer.id)).counts["checking-off"]).toBe(0);
    },
  );
});
