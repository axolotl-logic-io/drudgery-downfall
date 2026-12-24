import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";

describe("passage settings", () => {
  test("a passage is made and changed with a valid name, and a stranger can't change it", async () => {
    const { her: owner, herData: data, other: stranger } = await twoUsers();
    const { id: grimoireId } = await data.grimoire("Workshop");
    const fields = {
      grimoireId,
      name: "Plans",
      type: "task",
    };

    const invalid = await savePassageAction(
      {},
      formOf({ ...fields, name: " " }),
    );

    expect(invalid.nameProblem).toBe(PASSAGES_COPY.nameProblem("missing"));

    const { type: draftType } = invalid.draft ?? {};

    expect(draftType).toBe("task");
    expect(
      (await readPassages(owner.id, grimoireId)).map(({ name }) => name),
    ).toStrictEqual(["Tasks", "Ideas"]);

    await expect(savePassageAction({}, formOf(fields))).resolves.toStrictEqual({
      saved: true,
    });

    const passages = await readPassages(owner.id, grimoireId);
    const added = passages.at(-1);
    requireTestCondition(added !== undefined, "The new passage was not listed");

    expect(passages.map(({ name }) => name)).toStrictEqual([
      "Tasks",
      "Ideas",
      "Plans",
    ]);
    expect(added).toMatchObject({ type: "task" });

    const edit = formOf({
      ...fields,
      name: "  Sketches  ",
      type: "tally",
      passageId: added.id,
    });

    await expect(savePassageAction({}, edit)).resolves.toStrictEqual({
      saved: true,
    });
    expect((await readPassages(owner.id, grimoireId)).at(-1)).toMatchObject({
      id: added.id,
      name: "Sketches",
      type: "tally",
    });

    await signIn(stranger);

    expect((await savePassageAction({}, edit)).error).toBe(
      PASSAGES_COPY.unavailable,
    );
    await expect(readPassages(stranger.id, grimoireId)).resolves.toStrictEqual(
      [],
    );
  });
});
