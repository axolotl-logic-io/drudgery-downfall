// Essays for server tests, what they hold, and the lock that holds up their
// writes.
import { eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { savedPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { readEssayOutline } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type {
  ParagraphResult,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { inTurn } from "./lock-test-kit.ts";

async function testEssay(
  ownerId: UserId,
  grimoireId: GrimoireId,
  name: string,
): Promise<EssayAddress> {
  const essay = await savedPassage(ownerId, grimoireId, {
    type: "essay",
    name,
  });
  return { grimoireId, essayId: essay.id };
}

// Adds a section at the end of the essay, and answers its id.
async function addSection(
  user: UserId,
  address: EssayAddress,
  name: string,
): Promise<NodeId> {
  await changeOutline(user, address, {
    place: { kind: "end" },
    kind: "add",
    node: { kind: "section", name },
  });
  const { nodes } = await readEssayOutline(user, address);
  const added = nodes.find(
    (node) => node.kind === "section" && node.name === name,
  );
  requireTestCondition(added !== undefined, "The section was not added");
  return added.id;
}

function savedParagraph(result: ParagraphResult): ParagraphView {
  requireTestCondition(
    result.kind === "saved" && result.current !== undefined,
    `Paragraph save returned ${result.kind}`,
  );
  return result.current;
}

// An essay whose one paragraph is text, in a grimoire that its owner shares
// with member.
async function sharedEssay(
  text: string,
  at = new Date(),
): Promise<{
  readonly owner: User;
  readonly member: User;
  readonly address: EssayAddress;
  readonly first: ParagraphView;
}> {
  const { owner, member, grimoire } = await sharedGrimoire();
  const address = await testEssay(owner.id, grimoire.id, "River records");
  const first = savedParagraph(
    await saveParagraph(
      owner.id,
      address,
      { place: { kind: "end" }, text },
      at,
    ),
  );
  return { owner, member, address, first };
}

// The words that the essay's saves, removals and restorations add up to.
async function countedWords({ essayId }: EssayAddress): Promise<number> {
  const changes = await getDb()
    .select()
    .from(essayWordChanges)
    .where(eq(essayWordChanges.essayId, essayId));
  return changes.reduce(
    (sum, { wordsBefore, wordsAfter }) => sum + wordsAfter - wordsBefore,
    0,
  );
}

function lockEssay(
  tx: Transaction,
  { essayId }: EssayAddress,
): Promise<unknown> {
  return tx
    .select()
    .from(passages)
    .where(eq(passages.id, essayId))
    .for("update")
    .execute();
}

// Runs the writes while another transaction holds the essay, so each waits
// for the one before it. Answers their results.
async function writeInTurn(
  address: EssayAddress,
  ...writes: readonly (() => Promise<unknown>)[]
): Promise<unknown[]> {
  const settled = await inTurn((tx) => lockEssay(tx, address), ...writes);
  return settled.map((each) => {
    if (each.status === "rejected") {
      throw each.reason;
    }
    return each.value;
  });
}

export {
  addSection,
  countedWords,
  lockEssay,
  savedParagraph,
  sharedEssay,
  testEssay,
  writeInTurn,
};
