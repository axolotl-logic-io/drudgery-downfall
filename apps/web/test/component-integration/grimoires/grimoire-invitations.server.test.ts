// Quest invitations against the test database: inviting by email, which
// creates an invited account at once.

import { describe, expect, test, vi } from "vitest";
import { INVITATIONS_PER_HOUR } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_INVITATION_EMAIL_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { saveUserName } from "@/server/db/features/accounts/users-writes.ts";
import { answerInvitation } from "@/server/db/features/grimoires/invitation-answers.ts";
import { readEmailOutboxDir } from "@/server/infrastructure/env.ts";
import { emailsTo } from "../../support/email/outbox-files.ts";
import { listPendingGrimoires } from "../../support/grimoires/grimoire-list-test-kit.ts";
import {
  addInvitee,
  addMember,
  invite,
  ownerWithTwoGrimoires,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { matching } from "../../support/matchers.mts";
import { writeOnceRemoved } from "../../support/test-database/lock-test-kit.ts";
import { listGrimoirePeople } from "../../support/test-database/page-reads-test-kit.ts";
import {
  findUserByEmail,
  testAddress,
  testUser,
} from "../../support/test-database/user-test-kit.ts";
import { spyOnErrorLog } from "../errors/error-log-spy.ts";
import { emailSentTo } from "../test-database/sign-in-link-test-kit.ts";

describe("use_case_invite_to_grimoire", () => {
  test("inviting an existing user keeps their account, name and sign-up", async () => {
    const [{ owner, first }, existing] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);

    await expect(
      invite(owner, first.id, existing.email),
    ).resolves.toStrictEqual({
      kind: "invited",
    });
    await expect(findUserByEmail(existing.email)).resolves.toStrictEqual(
      existing,
    );
    await expect(listPendingGrimoires(existing.id)).resolves.toMatchObject([
      { questId: first.id, name: first.name },
    ]);
  });

  test("inviting the owner or a member changes nothing", async () => {
    const [{ owner, first }, member] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await addMember(owner, first.id, member);

    await expect(invite(owner, first.id, owner.email)).resolves.toStrictEqual({
      kind: "in-quest",
    });
    await expect(invite(member, first.id, member.email)).resolves.toStrictEqual(
      {
        kind: "in-quest",
      },
    );
  });

  test("a failed email keeps the invitation pending, logs the failure and resends on the next invite", async () => {
    expect.hasAssertions();

    const [{ owner, first }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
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
      matching.stringContaining("send quest invitation"),
      matching.any(String),
    );
    await expect(listPendingGrimoires(user.id)).resolves.toMatchObject([
      { questId: first.id },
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
    const [{ owner, first }, stranger, invitee] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
      testUser(),
    ]);
    await addInvitee(owner, first.id, invitee);

    await expect(
      Promise.all(
        [stranger, invitee].map((user) =>
          invite(user, first.id, testAddress()),
        ),
      ),
    ).resolves.toStrictEqual([{ kind: "not-found" }, { kind: "not-found" }]);
  });

  // The invitation waits for the removal, which commits first.
  test("a member removed while their invitation waits can't invite anyone", async () => {
    const [{ owner, first }, member] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await addMember(owner, first.id, member);
    const address = testAddress();

    await expect(
      writeOnceRemoved(member.id, first.id, () =>
        invite(member, first.id, address),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "not-found" } },
    ]);

    await expect(findUserByEmail(address)).resolves.toBeUndefined();
    await expect(emailsTo(address)).resolves.toStrictEqual([]);
  });

  test("a pending invitation shows its address, never the account's name, until it is accepted", async () => {
    const [{ owner, first }, named] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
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
    const [{ owner, first, second }, member] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await addMember(owner, first.id, member);

    await expect(
      invite(member, second.id, testAddress()),
    ).resolves.toStrictEqual({
      kind: "not-found",
    });
    await expect(invite(member, first.id, owner.email)).resolves.toStrictEqual({
      kind: "in-quest",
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

  test("the email names the quest and, from a member, its owner, lists what is shared and says when an account was set aside", async () => {
    const [{ owner, first }, member, existing] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
      testUser(),
    ]);
    await Promise.all([
      saveUserName(owner.id, "Rowan Owner"),
      saveUserName(member.id, "Mika Member"),
    ]);
    await addMember(owner, first.id, member);
    const address = testAddress();

    const fromMember = await emailSentTo(address, () =>
      invite(member, first.id, address),
    );

    expect(fromMember.subject).toBe(
      GRIMOIRE_INVITATION_EMAIL_COPY.subject(first.name),
    );
    expect(fromMember.text).toContain(
      GRIMOIRE_INVITATION_EMAIL_COPY.intro({
        invitedBy: "Mika Member",
        owner: "Rowan Owner",
        grimoireName: first.name,
      }),
    );
    expect(fromMember.text).toContain(
      GRIMOIRE_INVITATION_EMAIL_COPY.notExpected,
    );

    const fromOwner = await emailSentTo(existing.email, () =>
      invite(owner, first.id, existing.email),
    );

    expect(fromOwner.text).toContain(
      GRIMOIRE_INVITATION_EMAIL_COPY.intro({
        invitedBy: "Rowan Owner",
        owner: undefined,
        grimoireName: first.name,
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
