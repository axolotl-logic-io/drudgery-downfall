import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writeOnceRemoved } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import {
  addInvitee,
  addMember,
  addRemovedMember,
  ownerWithTwoGrimoires,
  sharedGrimoire,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";

const UNAVAILABLE: ActionResult = {
  kind: "problem",
  text: t("grimoire.unavailable"),
};

describe("grimoire status changes", () => {
  describe("deleting a grimoire", () => {
    test("a member can delete a grimoire and the owner's reads update", async () => {
      const { owner, member, grimoire } = await sharedGrimoire();
      const deletion = { grimoireId: grimoire.id, status: "deleted" };
      await signIn(member);

      await expect(
        doesWriteExpireRead(
          () => getGrimoire(owner.id, grimoire.id),
          async (): Promise<void> => {
            await expect(changeGrimoireStatusAction(sentRequest(deletion))).resolves.toStrictEqual({
              kind: "saved",
            });
          },
        ),
      ).resolves.toBe(true);
      await expect(getGrimoire(owner.id, grimoire.id)).resolves.toMatchObject({
        status: "deleted",
      });
      await expect(getGrimoire(member.id, grimoire.id)).resolves.toMatchObject({
        status: "deleted",
      });
      await expect(changeGrimoireStatusAction(sentRequest(deletion))).resolves.toStrictEqual({
        kind: "saved",
      });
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

  test.for([
    ["pending invitee", addInvitee],
    ["removed member", addRemovedMember],
    ["stranger", (): Promise<void> => Promise.resolve()],
  ] as const)("a %s cannot delete or restore another user's grimoire", async ([, join]) => {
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
  });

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
      changeGrimoireStatusAction(sentRequest({ grimoireId: "fox", status: "deleted" })),
    ).resolves.toStrictEqual(UNAVAILABLE);
  });

  test("a deletion sends the same statements however much the grimoire holds", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    await addMember(owner, second.id, await testUser());
    await addInvitee(owner, second.id, await testUser());
    await testData(owner).task(second, "Sweep");
    await testData(owner).task(second, "Water the ferns");
    const whenEmpty = await statementsOf(() => changeGrimoireStatus(owner.id, first.id, "deleted"));

    await expect(
      statementsOf(() => changeGrimoireStatus(owner.id, second.id, "deleted")),
    ).resolves.toStrictEqual(whenEmpty);
  });

  test("a member removed while their change waits changes nothing", async () => {
    const { member, grimoire } = await sharedGrimoire();

    await expect(
      writeOnceRemoved(member.id, grimoire.id, () =>
        changeGrimoireStatus(member.id, grimoire.id, "deleted"),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
    await expect(
      getDb()
        .select({ status: grimoires.status })
        .from(grimoires)
        .where(eq(grimoires.id, grimoire.id)),
    ).resolves.toStrictEqual([{ status: "active" }]);
  });
});
