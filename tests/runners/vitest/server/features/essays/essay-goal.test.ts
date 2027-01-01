import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { expiredReads } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readEssayExport,
  readEssayOutline,
  readEssayTools,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveEssayAction } from "@/actions/features/essays/essay-settings-actions.ts";
import { ESSAY_WORD_GOAL_MAX } from "@/shared/constants/essays.ts";

describe("an essay's word goal, saved with its settings", () => {
  test("members share the saved goal, and clearing it reaches both views", async () => {
    const { owner, member, goal } = await sharedGoal("Transportation");
    const address = await testEssay(owner.id, goal.id, "Night trains");
    const fields = {
      goalId: goal.id,
      essayId: address.essayId,
      name: "Night trains",
    };

    await expect(readEssayTools(owner.id, address)).resolves.toMatchObject({
      wordGoal: null,
      paragraphCount: 0,
    });

    await signIn(member);

    await expect(
      expiredReads(
        async () => {
          await expect(
            saveEssayAction(formOf({ ...fields, wordGoal: "2e3" })),
          ).resolves.toStrictEqual({ kind: "saved" });
        },
        () => readEssayOutline(owner.id, address),
        () => readEssayTools(owner.id, address),
      ),
    ).resolves.toStrictEqual([true, true]);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      wordGoal: 2000,
    });
    await expect(readEssayTools(owner.id, address)).resolves.toMatchObject({
      wordGoal: 2000,
    });

    await signIn(owner);
    const renamed = { ...fields, name: "Night trains in Europe" };

    await expect(saveEssayAction(formOf(renamed))).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(readEssayExport(member.id, address)).resolves.toMatchObject({
      title: renamed.name,
    });
    await expect(readEssayTools(member.id, address)).resolves.toMatchObject({
      wordGoal: 2000,
    });
    await expect(saveEssayAction(formOf({ ...renamed, wordGoal: "" }))).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(readEssayOutline(member.id, address)).resolves.toMatchObject({
      wordGoal: null,
    });
    await expect(readEssayTools(member.id, address)).resolves.toMatchObject({
      wordGoal: null,
    });
  });

  test("invalid goals and saves by outsiders leave the settings intact", async () => {
    const [owner, outsider] = await Promise.all([testUser(), testUser()]);
    const { id: goalId } = await testData(owner).goal("Design");
    const address = await testEssay(owner.id, goalId, "A chair");
    const fields = {
      goalId,
      essayId: address.essayId,
      name: "Chairs",
    };
    await signIn(owner);
    await Promise.all(
      ["0", "1.5", String(ESSAY_WORD_GOAL_MAX + 1)].map(async (wordGoal): Promise<void> => {
        await expect(saveEssayAction(formOf({ ...fields, wordGoal }))).resolves.toMatchObject({
          kind: "problem",
          field: "wordGoal",
          text: t("essay.invalidWordGoal", { max: ESSAY_WORD_GOAL_MAX }),
        });
      }),
    );
    await signIn(outsider);

    await expect(saveEssayAction(formOf({ ...fields, wordGoal: "1500" }))).resolves.toMatchObject({
      kind: "problem",
      text: t("essay.essayUnavailable"),
    });
    await expect(readEssayExport(owner.id, address)).resolves.toMatchObject({
      title: "A chair",
    });
    await expect(readEssayTools(owner.id, address)).resolves.toMatchObject({
      wordGoal: null,
    });
  });
});
