import { describe, expect, test } from "vitest";
import { testEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import {
  tagsExpiredBy,
  tagsKeptBy,
} from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readEssayExport,
  readEssayOutline,
  readEssayTools,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { ESSAY_WORD_GOAL_MAX } from "@/constants/features/essays/essays.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";

describe("an essay's word goal, saved with the passage's settings", () => {
  test("members share the saved goal, and clearing it reaches both views", async () => {
    expect.hasAssertions();

    const { owner, member, grimoire } = await sharedGrimoire("Transportation");
    const address = await testEssay(owner.id, grimoire.id, "Night trains");
    const fields = {
      grimoireId: grimoire.id,
      passageId: address.essayId,
      type: "essay",
      name: "Night trains",
    };
    const outlineTags = await tagsKeptBy(() =>
      readEssayOutline(owner.id, address),
    );
    const toolsTags = await tagsKeptBy(() => readEssayTools(owner.id, address));

    await expect(readEssayTools(owner.id, address)).resolves.toMatchObject({
      wordGoal: null,
      paragraphCount: 0,
    });

    await signIn(member);
    const expired = await tagsExpiredBy(async () => {
      await expect(
        savePassageAction({}, formOf({ ...fields, wordGoal: "2e3" })),
      ).resolves.toStrictEqual({ saved: true });
    });

    expect([...outlineTags].some((tag) => expired.has(tag))).toBe(true);
    expect([...toolsTags].some((tag) => expired.has(tag))).toBe(true);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      wordGoal: 2000,
    });
    await expect(readEssayTools(owner.id, address)).resolves.toMatchObject({
      wordGoal: 2000,
    });

    await signIn(owner);
    const renamed = { ...fields, name: "Night trains in Europe" };

    await expect(savePassageAction({}, formOf(renamed))).resolves.toStrictEqual(
      { saved: true },
    );
    await expect(readEssayExport(member.id, address)).resolves.toMatchObject({
      title: renamed.name,
    });
    await expect(readEssayTools(member.id, address)).resolves.toMatchObject({
      wordGoal: 2000,
    });
    await expect(
      savePassageAction({}, formOf({ ...renamed, wordGoal: "" })),
    ).resolves.toStrictEqual({ saved: true });
    await expect(readEssayOutline(member.id, address)).resolves.toMatchObject({
      wordGoal: null,
    });
    await expect(readEssayTools(member.id, address)).resolves.toMatchObject({
      wordGoal: null,
    });
  });

  test("invalid goals and saves by outsiders leave the settings intact", async () => {
    expect.hasAssertions();

    const [owner, outsider] = await Promise.all([testUser(), testUser()]);
    const { id: grimoireId } = await testData(owner).grimoire("Design");
    const address = await testEssay(owner.id, grimoireId, "A chair");
    const fields = {
      grimoireId,
      passageId: address.essayId,
      type: "essay",
      name: "Chairs",
    };
    await signIn(owner);
    await Promise.all(
      ["0", "1.5", String(ESSAY_WORD_GOAL_MAX + 1)].map(
        async (wordGoal): Promise<void> => {
          await expect(
            savePassageAction({}, formOf({ ...fields, wordGoal })),
          ).resolves.toMatchObject({ error: ESSAY_COPY.invalidWordGoal });
        },
      ),
    );
    await signIn(outsider);

    await expect(
      savePassageAction({}, formOf({ ...fields, wordGoal: "1500" })),
    ).resolves.toMatchObject({ error: PASSAGES_COPY.unavailable });
    await expect(readEssayExport(owner.id, address)).resolves.toMatchObject({
      title: "A chair",
    });
    await expect(readEssayTools(owner.id, address)).resolves.toMatchObject({
      wordGoal: null,
    });
  });
});
