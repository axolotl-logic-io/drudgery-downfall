import { describe, expect, test } from "vitest";
import {
  listQuickAddGrimoiresAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import { QUICK_ADD_MAX } from "@/constants/features/passages/passages.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import {
  PASSAGE_ID,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import type { QuickAddGrimoires } from "@/domain/features/quick-add/quick-add.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { matching } from "../../support/matchers.mts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  savedPassage,
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import {
  readGrimoirePassage,
  readTasksNow,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { savedWithHistory } from "../passages/saved-passage-change-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";

// A new user, signed in, with one grimoire of the name and its first passage.
async function ownerWithGrimoire(name: string): Promise<{
  readonly owner: User;
  readonly grimoire: Grimoire;
  readonly passageId: PassageId;
}> {
  const owner = await testUser();
  const grimoire = await testData(owner).grimoire(name);
  const { tasks } = await startingPassages(owner.id, grimoire.id);
  await signIn(owner);
  return { owner, grimoire, passageId: tasks.id };
}

async function offeredGrimoires(): Promise<QuickAddGrimoires["grimoires"]> {
  const answer = await listQuickAddGrimoiresAction();
  requireTestCondition(answer.kind === "saved", "Nothing was offered");
  return answer.grimoires;
}

describe("what Quick Add offers and saves", () => {
  test("a saved task expires the cached passage for grimoire members", async () => {
    const { owner, grimoire, passageId } = await ownerWithGrimoire("Pottery");
    const member = await testUser();
    await addMember(owner, grimoire.id, member);

    await expect(
      doesWriteExpireRead(
        () => readTasksNow(member.id, grimoire.id, passageId),
        () =>
          saveQuickAddAction({
            grimoireId: grimoire.id,
            passageId,
            text: "Wedge the clay",
          }),
      ),
    ).resolves.toBe(true);
    await expect(
      readTasksNow(member.id, grimoire.id, passageId),
    ).resolves.toMatchObject([{ text: "Wedge the clay" }]);
  });

  test("a grimoire's passages are offered, and text on two lines is refused for a task passage", async () => {
    const { owner, grimoire } = await ownerWithGrimoire("Pottery");
    const [offered] = await offeredGrimoires();
    const ideas = offered?.passages.find(({ name }) => name === "Ideas");
    requireTestCondition(ideas !== undefined, "Ideas was not offered");

    expect(offered).toMatchObject({
      id: grimoire.id,
      passages: [
        { name: "Tasks", type: "task" },
        { name: "Ideas", type: "task" },
      ],
    });

    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId: ideas.id,
        text: "Clay\nGlaze",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: QUICK_ADD_COPY.tooLongForPassage,
    });
    await expect(
      readTasksNow(owner.id, grimoire.id, PASSAGE_ID.parse(ideas.id)),
    ).resolves.toStrictEqual([]);
  });

  test("a task added checked off counts as checked off, and Undo unchecks it", async () => {
    const { owner, grimoire, passageId } = await ownerWithGrimoire("Pottery");
    const counts = await savedPassage(owner.id, grimoire.id, {
      name: "Counts",
      type: "tally",
    });

    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId,
        text: "Wedge the clay",
        checkedOff: true,
      }),
    ).resolves.toStrictEqual(savedWithHistory(grimoire.id, passageId, 2));
    // Only a task is checked off: a tally is added as it is.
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
      { text: "Wedge the clay", taskNumber: 1, checkedOff: true },
    ]);
    await expect(
      readTasksNow(owner.id, grimoire.id, counts.id),
    ).resolves.toMatchObject([
      {
        text: "Glazed pots",
        taskNumber: null,
        checkedOff: false,
        createdAt: matching.any(Date),
      },
    ]);
    expect((await readExperience(owner.id)).counts).toStrictEqual({
      ...NO_EVENTS,
      adding: 2,
      "checking-off": 1,
    });

    // The check-off is the passage's last change, which Undo takes back.
    const contents = await readGrimoirePassage(
      owner.id,
      grimoire.id,
      passageId,
    );
    requireTestCondition(contents !== undefined, "The passage was not read");

    await expect(
      writeAndReadPassage(owner.id, grimoire.id, passageId, {
        kind: "undo",
        version: contents.version,
      }),
    ).resolves.toMatchObject({
      kind: "saved",
      passage: { tasks: [{ text: "Wedge the clay", checkedOff: false }] },
    });
    expect((await readExperience(owner.id)).counts).toStrictEqual({
      ...NO_EVENTS,
      adding: 2,
    });
  });

  test("deleted grimoires stay out of Quick Add", async () => {
    const { owner, grimoire: active } = await ownerWithGrimoire("Pottery");
    const deleted = await testData(owner).grimoire("Old mugs");
    await changeGrimoireStatus(owner.id, deleted.id, "deleted");

    expect((await offeredGrimoires()).map(({ id }) => id)).toStrictEqual([
      active.id,
    ]);

    const { tasks: passage } = await startingPassages(owner.id, deleted.id);

    await expect(
      saveQuickAddAction({
        grimoireId: deleted.id,
        passageId: passage.id,
        text: "Too late",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: QUICK_ADD_COPY.passageUnavailable,
    });
    await expect(
      readTasksNow(owner.id, deleted.id, passage.id),
    ).resolves.toStrictEqual([]);
  });

  test("empty or over-long text is refused with its reason", async () => {
    const { owner, grimoire } = await ownerWithGrimoire("Pottery");
    const counts = await savedPassage(owner.id, grimoire.id, {
      name: "Counts",
      type: "tally",
    });
    const passageId = counts.id;
    const target = { grimoireId: grimoire.id, passageId };

    await expect(
      saveQuickAddAction({ ...target, text: " \n\t " }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: QUICK_ADD_COPY.problem("empty"),
    });
    await expect(
      saveQuickAddAction({
        ...target,
        text: "a".repeat(QUICK_ADD_MAX + 1),
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: QUICK_ADD_COPY.problem("too-long"),
    });
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toStrictEqual([]);

    const longest = "a".repeat(QUICK_ADD_MAX);

    await expect(
      saveQuickAddAction({ ...target, text: `  ${longest}  ` }),
    ).resolves.toStrictEqual(savedWithHistory(grimoire.id, passageId, 1));
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([{ text: longest }]);
  });

  test("a member is offered the shared grimoire and saves to it", async () => {
    const [{ owner, grimoire, passageId }, member] = await Promise.all([
      ownerWithGrimoire("Shared studio"),
      testUser(),
    ]);
    await addMember(owner, grimoire.id, member);
    await signIn(member);

    await expect(offeredGrimoires()).resolves.toMatchObject([
      { id: grimoire.id, sharing: { kind: "joined" } },
    ]);
    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId,
        text: "Buy glaze",
      }),
    ).resolves.toStrictEqual(savedWithHistory(grimoire.id, passageId, 1));
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([
      { text: "Buy glaze", taskNumber: 1, checkedOff: false },
    ]);
  });
});
