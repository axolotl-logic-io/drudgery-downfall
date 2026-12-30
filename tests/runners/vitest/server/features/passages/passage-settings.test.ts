import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";

describe("passage settings", () => {
  test("a passage is made and changed with a valid name, and a stranger can't change it", async () => {
    const { her: owner, herData: data, other: stranger } = await twoUsers();
    const { id: grimoireId } = await data.grimoire("Workshop");
    const fields = {
      grimoireId,
      name: "Plans",
      type: "task",
    };

    await expect(savePassageAction(formOf({ ...fields, name: " " }))).resolves.toMatchObject({
      kind: "problem",
      text: t("passages.nameProblem", {
        problem: "missing",
        max: PASSAGE_WORD_MAX,
      }),
      field: "name",
    });
    expect((await readPassages(owner.id, grimoireId)).map(({ name }) => name)).toStrictEqual([
      "Tasks",
      "Ideas",
    ]);

    await expect(savePassageAction(formOf(fields))).resolves.toStrictEqual({
      kind: "saved",
    });

    const passages = await readPassages(owner.id, grimoireId);
    const added = passages.at(-1);
    requireTestCondition(added !== undefined, "The new passage was not listed");

    expect(passages.map(({ name }) => name)).toStrictEqual(["Tasks", "Ideas", "Plans"]);
    expect(added).toMatchObject({ type: "task" });

    const edit = formOf({
      ...fields,
      name: "  Sketches  ",
      type: "tally",
      passageId: added.id,
    });

    await expect(savePassageAction(edit)).resolves.toStrictEqual({
      kind: "saved",
    });
    expect((await readPassages(owner.id, grimoireId)).at(-1)).toMatchObject({
      id: added.id,
      name: "Sketches",
      type: "tally",
    });

    const gone = await data.grimoire("Attic");
    await changeGrimoireStatus(owner.id, gone.id, "deleted");
    const moved = { ...fields, passageId: added.id, destination: gone.id };

    await expect(savePassageAction(formOf(moved))).resolves.toMatchObject({
      kind: "problem",
      text: t("passages.changeProblems.inactive"),
    });
    await expect(savePassageAction(formOf({ ...moved, type: "essay" }))).resolves.toMatchObject({
      kind: "problem",
      text: t("passages.changeProblems.invalid"),
    });

    await signIn(stranger);

    await expect(savePassageAction(edit)).resolves.toMatchObject({
      kind: "problem",
      text: t("passages.unavailable"),
    });
    await expect(readPassages(stranger.id, grimoireId)).resolves.toStrictEqual([]);
  });
});
