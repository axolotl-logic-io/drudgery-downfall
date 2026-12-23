import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { users } from "@/server/shared/db/tables/users.ts";
import { sharedGrimoire } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { writeAndReadPassage } from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import {
  lockAccount,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { startingPassages } from "../../support/test-database/page-reads-test-kit.ts";

describe("account deletion", () => {
  test.each([
    { role: "owner", undoRole: "member", expected: { kind: "missing" } },
    {
      role: "member",
      undoRole: "owner",
      expected: {
        kind: "saved",
        passage: { tasks: [{ checkedOff: true }] },
      },
    },
  ] as const)(
    "undo can race with deleting the $role who earned the check-off",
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
