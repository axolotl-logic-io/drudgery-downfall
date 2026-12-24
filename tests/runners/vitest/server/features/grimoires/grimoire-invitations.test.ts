import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { listPendingGrimoires } from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import { writeOnceRemoved } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { emailSentTo } from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { matching } from "#tests/runners/vitest/shared/matchers.mts";
import { emailsTo } from "#tests/shared/outbox-files-test-kit.ts";
import {
  addInvitee,
  addMember,
  invite,
  ownerWithTwoGrimoires,
  sharedGrimoire,
} from "#tests/shared/stored-members-test-kit.ts";
import { listGrimoirePeople } from "#tests/shared/test-database/page-reads-test-kit.ts";
import {
  findUserByEmail,
  testAddress,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { INVITATIONS_PER_HOUR } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_INVITATION_EMAIL_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { answerInvitation } from "@/server/features/grimoires/invitation-answer-writes.ts";
import { readEmailOutboxDir } from "@/server/shared/env.ts";
import { countedFor, setCountedFor } from "./invitation-limit-test-kit.ts";

describe("inviting someone to a grimoire", () => {
  test("inviting an existing user keeps their account, name and sign-up", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const existing = await testUser();

    await expect(
      invite(owner, first.id, existing.email),
    ).resolves.toStrictEqual({
      kind: "invited",
    });
    await expect(findUserByEmail(existing.email)).resolves.toStrictEqual(
      existing,
    );
    await expect(listPendingGrimoires(existing.id)).resolves.toMatchObject([
      { grimoireId: first.id, name: first.name },
    ]);
  });

  test("inviting the owner or a member changes nothing", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();

    await expect(
      invite(owner, grimoire.id, owner.email),
    ).resolves.toStrictEqual({
      kind: "in-grimoire",
    });
    await expect(
      invite(member, grimoire.id, member.email),
    ).resolves.toStrictEqual({
      kind: "in-grimoire",
    });
  });

  test("a failed email keeps the invitation pending, logs the failure and resends on the next invite", async () => {
    expect.hasAssertions();

    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    const errorLog = spyOnErrorLog();
    const outbox = readEmailOutboxDir();
    // A regular file cannot serve as an outbox directory.
    vi.stubEnv("EMAIL_OUTBOX_DIR", import.meta.filename);
    try {
      await expect(invite(owner, first.id, user.email)).resolves.toStrictEqual({
        kind: "unsent",
      });
    } finally {
      vi.stubEnv("EMAIL_OUTBOX_DIR", outbox);
    }

    await expect(emailsTo(user.email)).resolves.toStrictEqual([]);
    expect(errorLog).toHaveBeenCalledWith(
      matching.stringContaining("inviteToGrimoire"),
      matching.any(String),
    );
    await expect(listPendingGrimoires(user.id)).resolves.toMatchObject([
      { grimoireId: first.id },
    ]);

    const message = await emailSentTo(user.email, async () => {
      await expect(invite(owner, first.id, user.email)).resolves.toStrictEqual({
        kind: "invited",
      });
    });

    expect(message.subject).toBe(
      GRIMOIRE_INVITATION_EMAIL_COPY.subject(first.name),
    );
  });

  test("a stranger and a pending invitee can't invite anyone", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const [stranger, invitee] = [await testUser(), await testUser()];
    await addInvitee(owner, first.id, invitee);

    await expect(
      Promise.all(
        [stranger, invitee].map((user) =>
          invite(user, first.id, testAddress()),
        ),
      ),
    ).resolves.toStrictEqual([{ kind: "missing" }, { kind: "missing" }]);
  });

  // The invitation waits for the removal, which commits first.
  test("a member removed while their invitation waits can't invite anyone", async () => {
    const { member, grimoire } = await sharedGrimoire();
    const address = testAddress();

    await expect(
      writeOnceRemoved(member.id, grimoire.id, () =>
        invite(member, grimoire.id, address),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "missing" } },
    ]);

    await expect(findUserByEmail(address)).resolves.toBeUndefined();
    await expect(emailsTo(address)).resolves.toStrictEqual([]);
  });

  test("a pending invitation shows its address, never the account's name, until it is accepted", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const named = await testUser();
    await saveUserName(named.id, "Pat Pending");
    await addInvitee(owner, first.id, named);

    const people = await listGrimoirePeople(owner.id, first.id);

    expect(people?.invited).toStrictEqual([
      { id: named.id, displayName: named.email, invitedAt: matching.any(Date) },
    ]);
    expect(JSON.stringify(people)).not.toContain("Pat Pending");

    await expect(answerInvitation(named.id, first.id, "accept")).resolves.toBe(
      "accepted",
    );
    expect(
      (await listGrimoirePeople(owner.id, first.id))?.members,
    ).toStrictEqual([
      {
        id: named.id,
        displayName: "Pat Pending",
        joinedAt: matching.any(Date),
      },
    ]);
  });

  test("only invitations that go out count against the hourly limit", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const member = await testUser();
    await addMember(owner, first.id, member);

    await expect(
      invite(member, second.id, testAddress()),
    ).resolves.toStrictEqual({
      kind: "missing",
    });
    await expect(invite(member, first.id, owner.email)).resolves.toStrictEqual({
      kind: "in-grimoire",
    });

    const addresses = Array.from({ length: INVITATIONS_PER_HOUR }, () =>
      testAddress(),
    );

    await expect(
      Promise.all(
        addresses.map((address) => invite(member, first.id, address)),
      ),
    ).resolves.toStrictEqual(addresses.map(() => ({ kind: "invited" })));

    const late = testAddress();

    await expect(invite(member, first.id, late)).resolves.toStrictEqual({
      kind: "limited",
    });
    await expect(findUserByEmail(late)).resolves.toBeUndefined();
  });

  test("an invitation over the hourly limit still counts", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    await invite(owner, first.id, testAddress());
    await setCountedFor(owner, INVITATIONS_PER_HOUR);

    await expect(invite(owner, first.id, testAddress())).resolves.toStrictEqual(
      { kind: "limited" },
    );
    await expect(countedFor(owner)).resolves.toStrictEqual([
      INVITATIONS_PER_HOUR + 1,
    ]);
  });

  test("the email names the grimoire and, from a member, its owner, lists what is shared and says when an account was set aside", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const existing = await testUser();
    await Promise.all([
      saveUserName(owner.id, "Rowan Owner"),
      saveUserName(member.id, "Mika Member"),
    ]);
    const address = testAddress();

    const fromMember = await emailSentTo(address, () =>
      invite(member, grimoire.id, address),
    );

    expect(fromMember.subject).toBe(
      GRIMOIRE_INVITATION_EMAIL_COPY.subject(grimoire.name),
    );
    expect(fromMember.text).toContain(
      GRIMOIRE_INVITATION_EMAIL_COPY.intro({
        invitedBy: "Mika Member",
        owner: "Rowan Owner",
        grimoireName: grimoire.name,
      }),
    );
    expect(fromMember.text).toContain(
      GRIMOIRE_INVITATION_EMAIL_COPY.notExpected,
    );

    const fromOwner = await emailSentTo(existing.email, () =>
      invite(owner, grimoire.id, existing.email),
    );

    expect(fromOwner.text).toContain(
      GRIMOIRE_INVITATION_EMAIL_COPY.intro({
        invitedBy: "Rowan Owner",
        owner: undefined,
        grimoireName: grimoire.name,
      }),
    );
    expect(fromOwner.text).toContain(
      GRIMOIRE_INVITATION_EMAIL_COPY.notExpectedMember,
    );
    expect(fromOwner.text).not.toContain(
      GRIMOIRE_INVITATION_EMAIL_COPY.notExpected,
    );
  });
});
