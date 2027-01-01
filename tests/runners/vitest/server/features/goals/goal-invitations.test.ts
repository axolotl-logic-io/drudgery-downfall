import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { listPendingGoals } from "#tests/runners/vitest/server/shared/goal-list-test-kit.ts";
import { writeOnceRemoved } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { emailSentTo } from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { emailsTo } from "#tests/shared/outbox-files-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import {
  addInvitee,
  addMember,
  invite,
  ownerWithTwoGoals,
  sharedGoal,
} from "#tests/shared/stored-members-test-kit.ts";
import { listGoalPeople } from "#tests/shared/test-database/page-reads-test-kit.ts";
import {
  findUserByEmail,
  testAddress,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { answerInvitation } from "@/server/features/goals/invitation-answer-writes.ts";
import { readEmailOutboxDir } from "@/server/shared/env.ts";
import { INVITATIONS_PER_HOUR } from "@/shared/constants/goals.ts";
import { countedFor, setCountedFor } from "./invitation-limit-test-kit.ts";

describe("inviting someone to a goal", () => {
  test("inviting an existing user keeps their account, name and sign-up", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    const existing = await testUser();

    await expect(invite(owner, first.id, existing.email)).resolves.toStrictEqual({
      kind: "invited",
    });
    await expect(findUserByEmail(existing.email)).resolves.toStrictEqual(existing);
    await expect(listPendingGoals(existing.id)).resolves.toMatchObject([
      { goalId: first.id, name: first.name },
    ]);
  });

  test("inviting the owner or a member changes nothing", async () => {
    const { owner, member, goal } = await sharedGoal();

    await expect(invite(owner, goal.id, owner.email)).resolves.toStrictEqual({
      kind: "in-goal",
    });
    await expect(invite(member, goal.id, member.email)).resolves.toStrictEqual({
      kind: "in-goal",
    });
  });

  test("a failed email keeps the invitation pending, logs the failure and resends on the next invite", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    const user = await testUser();
    const errorLog = spyOnErrorLog();
    const outbox = readEmailOutboxDir();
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
      expect.stringContaining("inviteToGoal"),
      expect.any(String),
    );
    await expect(listPendingGoals(user.id)).resolves.toMatchObject([{ goalId: first.id }]);

    const message = await emailSentTo(user.email, async () => {
      await expect(invite(owner, first.id, user.email)).resolves.toStrictEqual({
        kind: "invited",
      });
    });

    expect(message.subject).toBe(t("invitationEmail.subject", { goalName: first.name }));
  });

  test("a stranger and a pending invitee can't invite anyone", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    const [stranger, invitee] = [await testUser(), await testUser()];
    await addInvitee(owner, first.id, invitee);

    await expect(
      Promise.all([stranger, invitee].map((user) => invite(user, first.id, testAddress()))),
    ).resolves.toStrictEqual([{ kind: "missing" }, { kind: "missing" }]);
  });

  test("a member removed while their invitation waits can't invite anyone", async () => {
    const { member, goal } = await sharedGoal();
    const address = testAddress();

    await expect(
      writeOnceRemoved(member.id, goal.id, () => invite(member, goal.id, address)),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);

    await expect(findUserByEmail(address)).resolves.toBeUndefined();
    await expect(emailsTo(address)).resolves.toStrictEqual([]);
  });

  test("a pending invitation shows its address, never the account's name, until it is accepted", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    const named = await testUser();
    await saveUserName(named.id, "Pat Pending");
    await addInvitee(owner, first.id, named);

    const people = await listGoalPeople(owner.id, first.id);

    expect(people?.invited).toStrictEqual([{ id: named.id, displayName: named.email }]);
    expect(JSON.stringify(people)).not.toContain("Pat Pending");

    await expect(answerInvitation(named.id, first.id, "accept")).resolves.toStrictEqual({
      kind: "saved",
    });
    expect((await listGoalPeople(owner.id, first.id))?.members).toStrictEqual([
      {
        id: named.id,
        displayName: "Pat Pending",
      },
    ]);
  });

  test("only invitations that go out count against the hourly limit", async () => {
    const { owner, first, second } = await ownerWithTwoGoals();
    const member = await testUser();
    await addMember(owner, first.id, member);

    await expect(invite(member, second.id, testAddress())).resolves.toStrictEqual({
      kind: "missing",
    });
    await expect(invite(member, first.id, owner.email)).resolves.toStrictEqual({
      kind: "in-goal",
    });

    const addresses = Array.from({ length: INVITATIONS_PER_HOUR }, () => testAddress());

    await expect(
      Promise.all(addresses.map((address) => invite(member, first.id, address))),
    ).resolves.toStrictEqual(addresses.map(() => ({ kind: "invited" })));

    const late = testAddress();

    await expect(invite(member, first.id, late)).resolves.toStrictEqual({
      kind: "limited",
    });
    await expect(findUserByEmail(late)).resolves.toBeUndefined();
  });

  test("an invitation over the hourly limit still counts", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    await invite(owner, first.id, testAddress());
    await setCountedFor(owner, INVITATIONS_PER_HOUR);

    await expect(invite(owner, first.id, testAddress())).resolves.toStrictEqual({
      kind: "limited",
    });
    await expect(countedFor(owner)).resolves.toStrictEqual([INVITATIONS_PER_HOUR + 1]);
  });

  test("the email names the goal and, from a member, its owner, lists what is shared and says what to do if it was unexpected", async () => {
    const { owner, member, goal } = await sharedGoal();
    const existing = await testUser();
    await Promise.all([
      saveUserName(owner.id, "Rowan Owner"),
      saveUserName(member.id, "Mika Member"),
    ]);
    const address = testAddress();

    const fromMember = await emailSentTo(address, () => invite(member, goal.id, address));

    expect(fromMember.subject).toBe(t("invitationEmail.subject", { goalName: goal.name }));
    expect(fromMember.text).toContain(
      t("invitationEmail.introFromOther", {
        invitedBy: "Mika Member",
        owner: "Rowan Owner",
        goalName: goal.name,
      }),
    );
    expect(fromMember.text).toContain(t("invitationEmail.notExpected"));

    const fromOwner = await emailSentTo(existing.email, () =>
      invite(owner, goal.id, existing.email),
    );

    expect(fromOwner.text).toContain(
      t("invitationEmail.intro", {
        invitedBy: "Rowan Owner",
        goalName: goal.name,
      }),
    );
    expect(fromOwner.text).toContain(t("invitationEmail.notExpectedMember"));
  });
});
