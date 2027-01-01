import { describe, expect, test } from "vitest";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData, writeAndReadPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow, startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { removeLabelAction, renameLabelAction } from "@/actions/features/passages/label-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Label } from "@/domain/features/passages/label.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { removeLabel } from "@/server/features/passages/label-writes.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { goalRoute } from "@/web/features/goals/goal-route.tsx";

interface LabelledHabits {
  readonly owner: User;
  readonly goalId: GoalId;
  readonly habits: PassageId;
  readonly studio: Label;
}

async function addHabit(
  user: User,
  { goalId, habits }: Pick<LabelledHabits, "goalId" | "habits">,
  text: string,
  label: string | null,
): Promise<Label | null> {
  const { passage } = await writeAndReadPassage(user.id, goalId, habits, {
    kind: "add",
    text,
    label,
  });
  return passage?.tasks.find((task) => task.text === text)?.label ?? null;
}

/** A signed-in person's goal, with one habit under "Studio" and one without a label. */
async function labelledHabits(): Promise<LabelledHabits> {
  const owner = await testUser();
  const { id: goalId } = await testData(owner).goal();
  const place = { goalId, habits: (await startingPassages(owner.id, goalId)).habits.id };
  const studio = await addHabit(owner, place, "Sketch", "Studio");
  await addHabit(owner, place, "Stretch", null);
  requireTestCondition(studio !== null, "The habit has a label");
  await signIn(owner);
  return { owner, ...place, studio };
}

async function habitLabels(
  user: User,
  { goalId, habits }: LabelledHabits,
): Promise<Record<string, string | undefined>> {
  const tasks = await readTasksNow(user.id, goalId, habits);
  return Object.fromEntries(tasks.map(({ text, label }) => [text, label?.name]));
}

describe("adding a label", () => {
  test("it is made once, whatever its capitals", async () => {
    const { owner, studio, ...place } = await labelledHabits();

    await expect(addHabit(owner, place, "Sweep", "studio")).resolves.toStrictEqual(studio);
  });
});

describe("changing a label", () => {
  test("a new name shows on its items, for a member too, and the case of a name can change", async () => {
    const labelled = await labelledHabits();
    const { owner, goalId, studio } = labelled;
    const member = await testUser();
    await addMember(owner, goalId, member);
    await signIn(member);
    const address = { goalId, labelId: studio.id };

    await expect(renameLabelAction({ ...address, name: " STUDIO " })).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(habitLabels(owner, labelled)).resolves.toStrictEqual({
      Sketch: "STUDIO",
      Stretch: undefined,
    });
  });

  test("another label's name is refused, whatever its capitals", async () => {
    const labelled = await labelledHabits();
    const { owner, goalId, studio } = labelled;
    await addHabit(owner, labelled, "Weed", "Garden");

    await expect(
      renameLabelAction({ goalId, labelId: studio.id, name: "garden" }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("labels.nameTaken", { name: "Garden" }),
      field: "name",
    });
    await expect(habitLabels(owner, labelled)).resolves.toMatchObject({ Sketch: "Studio" });
  });

  test.for([
    ["missing", " "],
    ["multiLine", "Studio\nGarden"],
    ["tooLong", "x".repeat(PASSAGE_WORD_MAX + 1)],
  ] as const)("a name that is %s says what to change", async ([problem, name]) => {
    const { goalId, studio } = await labelledHabits();

    await expect(renameLabelAction({ goalId, labelId: studio.id, name })).resolves.toStrictEqual({
      kind: "problem",
      text: t("labels.nameProblem", { problem, max: PASSAGE_WORD_MAX }),
      field: "name",
    });
  });

  test("removing it keeps its items, and expires what others read", async () => {
    const labelled = await labelledHabits();
    const { owner, goalId, studio } = labelled;

    await expect(
      doesWriteExpireRead(
        () => habitLabels(owner, labelled),
        () => removeLabel(owner.id, { goalId, labelId: studio.id }),
      ),
    ).resolves.toBe(true);
    await expect(habitLabels(owner, labelled)).resolves.toStrictEqual({
      Sketch: undefined,
      Stretch: undefined,
    });
  });

  test("a label is out of reach for other people, through another goal, and once it is removed", async () => {
    const labelled = await labelledHabits();
    const { owner, goalId, studio } = labelled;
    const other = await testData(owner).goal("Another goal");
    const unavailable = { kind: "problem", text: t("labels.unavailable") };
    const address = { goalId, labelId: studio.id };

    await expect(removeLabelAction({ ...address, goalId: other.id })).resolves.toStrictEqual(
      unavailable,
    );
    await expect(
      renameLabelAction({ ...address, goalId: other.id, name: "Shed" }),
    ).resolves.toStrictEqual(unavailable);

    await signIn(await testUser());

    await expect(removeLabelAction(address)).resolves.toStrictEqual(unavailable);
    await expect(renameLabelAction({ ...address, name: "Shed" })).resolves.toStrictEqual(
      unavailable,
    );
    await expect(habitLabels(owner, labelled)).resolves.toMatchObject({ Sketch: "Studio" });

    await signIn(owner);

    await expect(removeLabelAction(address)).resolves.toStrictEqual({ kind: "saved" });
    await expect(removeLabelAction(address)).resolves.toStrictEqual(unavailable);
    await expect(renameLabelAction(sentRequest({ name: "Shed" }))).resolves.toStrictEqual(
      unavailable,
    );
  });
});

describe("the address that a label had as a list of its own", () => {
  function openPage(goalId: GoalId, section: string): Promise<unknown> {
    return goalRoute({ goalId, part: section, query: {} });
  }

  test("leads to its goal", async () => {
    const { goalId, studio } = await labelledHabits();

    await expect(redirectOf(() => openPage(goalId, studio.id))).resolves.toBe(goalPath(goalId));
  });

  test("leads a member to the goal too", async () => {
    const { owner, goalId, studio } = await labelledHabits();
    const member = await testUser();
    await addMember(owner, goalId, member);
    await signIn(member);

    await expect(redirectOf(() => openPage(goalId, studio.id))).resolves.toBe(goalPath(goalId));
  });

  test("shows the goal itself once the label is removed", async () => {
    const { owner, goalId, studio } = await labelledHabits();
    await removeLabel(owner.id, { goalId, labelId: studio.id });

    await expect(openPage(goalId, studio.id)).resolves.toBeDefined();
  });
});
