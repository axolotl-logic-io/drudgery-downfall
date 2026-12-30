import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import {
  listGrimoires,
  listPendingGrimoires,
  readGrimoireEntries,
} from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import {
  accountOf,
  addInvitee,
  addMember,
  ownerWithTwoGrimoires,
  sharedGrimoire,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testAddress, testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import {
  inviteToGrimoireAction,
  removeFromGrimoireAction,
} from "@/actions/features/grimoires/membership-actions.ts";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";

function sharingOf(grimoires: readonly Grimoire[], id: string): unknown {
  return grimoires.find((grimoire) => grimoire.id === id)?.sharing;
}

describe("how a grimoire is shared, wherever grimoires are listed", () => {
  test("the owner's grimoire with members is shared, a member sees its owner, and private grimoires stay unmarked", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const member = await testUser();
    await saveUserName(owner.id, "Rowan Owner");
    await addMember(owner, first.id, member);
    const own = await testData(member).grimoire();

    const { tasks } = await startingPassages(member.id, first.id);

    await expect(
      writePassageContents(member.id, first.id, tasks.id, {
        kind: "add",
        text: "Sketch the shared grimoire",
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    const [ownerGrimoires, memberGrimoires, [newest]] = await Promise.all([
      listGrimoires(owner.id),
      listGrimoires(member.id),
      readGrimoireEntries(member.id),
    ]);

    expect(sharingOf(ownerGrimoires, first.id)).toStrictEqual({
      kind: "shared",
    });
    expect(sharingOf(ownerGrimoires, second.id)).toStrictEqual({
      kind: "private",
    });
    expect(sharingOf(memberGrimoires, first.id)).toStrictEqual({
      kind: "joined",
      owner: "Rowan Owner",
    });
    expect(sharingOf(memberGrimoires, own.id)).toStrictEqual({
      kind: "private",
    });
    expect(newest?.grimoire).toMatchObject({
      id: first.id,
      sharing: { kind: "joined", owner: "Rowan Owner" },
    });
  });
});

describe("grimoire members", () => {
  test("a member can rename and delete the grimoire, invite people and remove other members, but not its owner", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const other = await testUser();
    await addMember(owner, grimoire.id, other);
    const name = "Shared work";
    const email = testAddress();
    await signIn(member);

    await expect(
      renameGrimoireAction(formOf({ grimoireId: grimoire.id, name })),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      changeGrimoireStatusAction({
        grimoireId: grimoire.id,
        status: "deleted",
      }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(getGrimoire(owner.id, grimoire.id)).resolves.toMatchObject({
      name,
      status: "deleted",
    });
    await expect(inviteToGrimoireAction({ grimoireId: grimoire.id, email })).resolves.toMatchObject(
      { kind: "saved" },
    );

    const invitee = await accountOf(email);

    await expect(listPendingGrimoires(invitee.id)).resolves.toMatchObject([
      { grimoireId: grimoire.id },
    ]);
    await expect(
      removeFromGrimoireAction({ grimoireId: grimoire.id, person: owner.id }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(getGrimoire(owner.id, grimoire.id)).resolves.toBeDefined();
    await expect(
      removeFromGrimoireAction({ grimoireId: grimoire.id, person: other.id }),
    ).resolves.toStrictEqual({ kind: "saved", removed: "member" });
    await expect(getGrimoire(other.id, grimoire.id)).resolves.toBeUndefined();
  });

  test("someone who leaves opens Grimoires, and withdrawing an invitation says so", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const invitee = await testUser();
    await addInvitee(owner, grimoire.id, invitee);
    await signIn(member);

    await expect(
      removeFromGrimoireAction({ grimoireId: grimoire.id, person: invitee.id }),
    ).resolves.toStrictEqual({ kind: "saved", removed: "invitation" });
    await expectRedirect(
      () =>
        removeFromGrimoireAction({
          grimoireId: grimoire.id,
          person: member.id,
        }),
      GRIMOIRES_PATH,
    );
    await expect(getGrimoire(member.id, grimoire.id)).resolves.toBeUndefined();
  });

  test("a removal that comes again finds nothing to change", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const removal = { grimoireId: grimoire.id, person: member.id };
    await removeFromGrimoire(owner.id, removal);

    await expect(removeFromGrimoire(owner.id, removal)).resolves.toStrictEqual({ kind: "missing" });
  });

  test("removing or inviting when it is too late refreshes what the member sees", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    await removeFromGrimoire(owner.id, {
      grimoireId: grimoire.id,
      person: member.id,
    });
    const own = await testData(member).grimoire();
    await signIn(member);

    await expect(
      doesWriteExpireRead(
        () => getGrimoire(member.id, own.id),
        () =>
          removeFromGrimoireAction({
            grimoireId: grimoire.id,
            person: owner.id,
          }),
      ),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(
        () => getGrimoire(member.id, own.id),
        () =>
          inviteToGrimoireAction({
            grimoireId: grimoire.id,
            email: testAddress(),
          }),
      ),
    ).resolves.toBe(true);
  });

  test("malformed requests are answered", async () => {
    await signIn(await testUser());

    await expect(
      removeFromGrimoireAction(sentRequest({ grimoireId: "fox" })),
    ).resolves.toMatchObject({
      kind: "problem",
    });
    await expect(
      inviteToGrimoireAction(sentRequest({ grimoireId: "fox", email: testAddress() })),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("grimoire.unavailable"),
    });
  });
});
