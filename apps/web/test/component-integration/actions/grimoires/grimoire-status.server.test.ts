import { describe, expect, test } from "vitest";
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import {
  addInvitee,
  addRemovedMember,
  sharedGrimoire,
} from "../../../support/grimoires/grimoire-members-test-kit.ts";
import { testData } from "../../../support/test-database/data-test-kit.ts";
import { testUser } from "../../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../../test-database/read-cache-test-kit.ts";
import { signIn } from "../../test-database/session-test-kit.ts";

const UNAVAILABLE: ActionResult = {
  kind: "problem",
  text: GRIMOIRE_COPY.unavailable,
};

describe("grimoire status changes", () => {
  describe("deleting a grimoire", () => {
    test("a member can delete a grimoire and the owner's reads update", async () => {
      expect.hasAssertions();

      const { owner, member, grimoire } = await sharedGrimoire();
      const deletion = { grimoireId: grimoire.id, status: "deleted" };
      await signIn(member);

      await expect(
        doesWriteExpireRead(
          () => getGrimoire(owner.id, grimoire.id),
          async (): Promise<void> => {
            await expect(
              changeGrimoireStatusAction(deletion),
            ).resolves.toStrictEqual({ kind: "saved" });
          },
        ),
      ).resolves.toBe(true);
      await expect(getGrimoire(owner.id, grimoire.id)).resolves.toMatchObject({
        status: "deleted",
      });
      await expect(getGrimoire(member.id, grimoire.id)).resolves.toMatchObject({
        status: "deleted",
      });
      await expect(changeGrimoireStatusAction(deletion)).resolves.toStrictEqual(
        { kind: "saved" },
      );
    });
  });

  describe("restoring a grimoire", () => {
    test("restoring makes the same grimoire active again", async () => {
      const owner = await testUser();
      const grimoire = await testData(owner).grimoire();
      await changeGrimoireStatus(owner.id, grimoire.id, "deleted");
      await signIn(owner);

      await expect(
        changeGrimoireStatusAction({
          grimoireId: grimoire.id,
          status: "active",
        }),
      ).resolves.toStrictEqual({ kind: "saved" });
      await expect(getGrimoire(owner.id, grimoire.id)).resolves.toMatchObject({
        id: grimoire.id,
        status: "active",
      });
    });
  });

  test.each([
    ["pending invitee", addInvitee],
    ["removed member", addRemovedMember],
    ["stranger", (): Promise<void> => Promise.resolve()],
  ] as const)(
    "a %s cannot delete or restore another user's grimoire",
    async (_role, join) => {
      const [owner, outsider] = await Promise.all([testUser(), testUser()]);
      const grimoire = await testData(owner).grimoire();
      await join(owner, grimoire.id, outsider);
      await signIn(outsider);

      await expect(
        changeGrimoireStatusAction({
          grimoireId: grimoire.id,
          status: "deleted",
        }),
      ).resolves.toStrictEqual(UNAVAILABLE);
      await expect(getGrimoire(owner.id, grimoire.id)).resolves.toMatchObject({
        status: "active",
      });

      await changeGrimoireStatus(owner.id, grimoire.id, "deleted");

      await expect(
        changeGrimoireStatusAction({
          grimoireId: grimoire.id,
          status: "active",
        }),
      ).resolves.toStrictEqual(UNAVAILABLE);
      await expect(getGrimoire(owner.id, grimoire.id)).resolves.toMatchObject({
        status: "deleted",
      });
    },
  );

  test("a grimoire that is no longer open refreshes the user's reads", async () => {
    const [owner, outsider] = await Promise.all([testUser(), testUser()]);
    const grimoire = await testData(owner).grimoire();
    const own = await testData(outsider).grimoire();

    await expect(
      doesWriteExpireRead(
        () => getGrimoire(outsider.id, own.id),
        () => changeGrimoireStatus(outsider.id, grimoire.id, "deleted"),
      ),
    ).resolves.toBe(true);
  });

  test("a malformed request is answered", async () => {
    await signIn(await testUser());

    await expect(
      changeGrimoireStatusAction({ grimoireId: "fox", status: "deleted" }),
    ).resolves.toStrictEqual(UNAVAILABLE);
  });
});
