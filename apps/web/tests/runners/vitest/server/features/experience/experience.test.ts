import { describe, expect, test } from "vitest";
import { saveQuickAddAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { removeEssay } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";
import { sharedGrimoire } from "../../../../../shared/stored-members-test-kit.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../../../../shared/test-database/data-test-kit.ts";
import { startingPassages } from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";
import { testEssay } from "../../shared/essay-test-kit.ts";
import { readExperience } from "../../shared/experience-test-kit.ts";
import { signIn } from "../../shared/session-test-kit.ts";

// The experience the first circle ends at, where the second starts.
const SECOND_CIRCLE_START = 5;
const FIRST_WRITING_EVENT_WORDS = 100;

// A new user's grimoire and its two starting passages.
async function ownGrimoire(): Promise<{
  readonly owner: User;
  readonly grimoire: Grimoire;
  readonly tasks: Passage;
  readonly ideas: Passage;
}> {
  const owner = await testUser();
  const grimoire = await testData(owner).grimoire();
  return {
    owner,
    grimoire,
    ...(await startingPassages(owner.id, grimoire.id)),
  };
}

describe("experience", () => {
  test("an uncheck takes back the experience of the person who checked the task off, and Undo gives it back", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const { tasks: passage } = await startingPassages(member.id, grimoire.id);
    const added = await writeAndReadPassage(
      member.id,
      grimoire.id,
      passage.id,
      {
        kind: "add",
        text: "Pack lunch",
      },
    );
    const task = added.passage?.tasks[0];
    requireTestCondition(task !== undefined, "Missing task");
    await writeAndReadPassage(owner.id, grimoire.id, passage.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });
    await changeGrimoireStatus(member.id, grimoire.id, "deleted");

    expect((await readExperience(member.id)).counts).toMatchObject({
      adding: 1,
    });
    expect((await readExperience(owner.id)).counts["checking-off"]).toBe(1);

    const unchecked = await writeAndReadPassage(
      member.id,
      grimoire.id,
      passage.id,
      {
        kind: "check",
        id: task.id,
        checkedOff: false,
      },
    );
    await changeGrimoireStatus(owner.id, grimoire.id, "active");

    expect((await readExperience(member.id)).experience).toBe(1);
    expect((await readExperience(owner.id)).experience).toBe(0);

    const version = unchecked.passage?.version;
    requireTestCondition(version !== undefined, "Missing version to undo");

    await expect(
      writeAndReadPassage(member.id, grimoire.id, passage.id, {
        kind: "undo",
        version,
      }),
    ).resolves.toMatchObject({
      kind: "saved",
      passage: { tasks: [{ checkedOff: true }] },
    });
    expect((await readExperience(owner.id)).counts["checking-off"]).toBe(1);
    expect((await readExperience(member.id)).counts["checking-off"]).toBe(0);
  });

  test("removing an essay keeps its Writing events", async () => {
    const { owner, grimoire } = await ownGrimoire();
    const address = await testEssay(owner.id, grimoire.id, "River records");
    const before = await readExperience(owner.id);
    const saved = await saveParagraph(owner.id, address, {
      text: "river ".repeat(FIRST_WRITING_EVENT_WORDS),
    });

    expect(saved.kind).toBe("saved");
    await expect(removeEssay(owner.id, address)).resolves.toBe("removed");
    await expect(readExperience(owner.id)).resolves.toMatchObject({
      counts: { writing: 1 },
      experience: before.experience + 1,
    });
  });

  test("a new user starts at Circle 1 · Initiate with no events", async () => {
    const user = await testUser();

    await expect(readExperience(user.id)).resolves.toStrictEqual({
      counts: NO_EVENTS,
      experience: 0,
      slayingExperience: 0,
      circle: 1,
      title: "Initiate",
      circleStart: 0,
      nextCircleStart: SECOND_CIRCLE_START,
    });
  });

  test("removing a task keeps the experience for adding it", async () => {
    const { owner, grimoire, tasks } = await ownGrimoire();
    const added = await writeAndReadPassage(owner.id, grimoire.id, tasks.id, {
      kind: "add",
      text: "Sweep the studio",
    });
    const [task] = added.passage?.tasks ?? [];
    requireTestCondition(task !== undefined, "Missing task");

    await expect(
      writeAndReadPassage(owner.id, grimoire.id, tasks.id, {
        kind: "remove",
        id: task.id,
      }),
    ).resolves.toMatchObject({ kind: "saved", passage: { tasks: [] } });
    expect((await readExperience(owner.id)).counts.adding).toBe(1);
  });

  test("a task added from Quick Add earns an Adding event", async () => {
    const { owner, grimoire, tasks } = await ownGrimoire();
    await signIn(owner);

    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId: tasks.id,
        text: "Order cones",
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    expect((await readExperience(owner.id)).counts.adding).toBe(1);
  });
});
