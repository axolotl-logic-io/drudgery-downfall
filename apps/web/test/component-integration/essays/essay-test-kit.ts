// Essays for server tests, and the lock that holds up their writes.
import { eq } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  ParagraphResult,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { writeWhileHeld } from "../../support/test-database/lock-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

async function testEssay(
  ownerId: UserId,
  questId: GrimoireId,
  name: string,
): Promise<EssayAddress> {
  const essay = await savePassage(ownerId, questId, { type: "essay", name });
  requireTestCondition(
    typeof essay === "object" && "id" in essay,
    "Essay not created",
  );
  return { questId, essayId: essay.id };
}

function savedParagraph(result: ParagraphResult): ParagraphView {
  requireTestCondition(
    result.kind === "saved" && result.current !== undefined,
    `Paragraph save returned ${result.kind}`,
  );
  return result.current;
}

// An essay whose one paragraph is text, in a quest that its owner shares with member.
async function sharedEssay(
  text: string,
  at = new Date(),
): Promise<{
  readonly owner: User;
  readonly member: User;
  readonly address: EssayAddress;
  readonly first: ParagraphView;
}> {
  const [owner, member] = await Promise.all([testUser(), testUser()]);
  const { id: questId } = await testData(owner).quest();
  await addMember(owner, questId, member);
  const address = await testEssay(owner.id, questId, "River records");
  const first = savedParagraph(
    await saveParagraph(owner.id, address, { text }, at),
  );
  return { owner, member, address, first };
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
async function inTurn(
  address: EssayAddress,
  ...writes: readonly (() => Promise<unknown>)[]
): Promise<unknown[]> {
  const settled = await writeWhileHeld(
    async (tx, startWrites) => {
      await lockEssay(tx, address);
      await startWrites();
    },
    ...writes,
  );
  return settled.map((each) => {
    if (each.status === "rejected") {
      throw each.reason;
    }
    return each.value;
  });
}

export { inTurn, lockEssay, savedParagraph, sharedEssay, testEssay };
