// The outline that a save reads again once it has waited for another.
import { expect, test } from "vitest";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { sharedEssay, writeInTurn } from "./essay-test-kit.ts";

test("only a save that waited for another reads the outline twice", async () => {
  const { owner, member, address, first } = await sharedEssay("It rained.");
  const { id, version } = first;

  const statements = await statementsOf(() =>
    expect(
      writeInTurn(
        address,
        () => saveParagraph(owner.id, address, { id, version, text: "Snow." }),
        () => saveParagraph(member.id, address, { text: "It thawed." }),
      ),
    ).resolves.toMatchObject([{ kind: "saved" }, { kind: "saved" }]),
  );

  const reads = statements.filter((each) => each.includes("seenVersion"));
  const saves = statements.filter((each) => each.includes("write_0"));
  // The first save reads once, and the second twice.
  expect(reads).toHaveLength(1 + 2);
  expect(saves).toHaveLength(2);
});
