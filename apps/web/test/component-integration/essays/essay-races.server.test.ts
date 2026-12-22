// Writes to one essay that meet each other, or a change to who may write or
// what they cite: the later one waits, and then acts on what it finds.
import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { removeEssayAction } from "@/actions/essays/essay-actions.ts";
import type { User } from "@/domain/accounts/user.ts";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type {
  ParagraphResult,
  ParagraphView,
} from "@/domain/essays/paragraph.ts";
import {
  readEssayOutline,
  readParagraphEditor,
} from "@/server/db/features/essays/essay-reads.ts";
import { changeOutline } from "@/server/db/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { removeZoteroPassage } from "@/server/db/features/zotero/zotero-passage-writes.ts";
import { getDb, type Transaction } from "@/server/db/shared/client.ts";
import { essayCitations, outlineNodes } from "@/server/db/tables/essays.ts";
import { grimoireMembers } from "@/server/db/tables/grimoire-members.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { userMessage } from "@/shared/errors/app-error.ts";
import { citationMarker } from "@/shared/text/essays/citation-marker.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import { writeWhileHeld } from "../../support/test-database/lock-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "../../support/zotero/zotero-test-kit.ts";
import { spyOnErrorLog } from "../errors/error-log-spy.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { savedParagraph, testEssay } from "./essay-test-kit.ts";

// Under a hundred on its own; one more save of LATER_WORDS passes a hundred,
// and a second one doesn't reach the next.
const FIRST_WORDS = 30;
const LATER_WORDS = 80;

function prose(word: string, count: number): string {
  return `${word} `.repeat(count).trim();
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

function lockGrimoire(
  tx: Transaction,
  { questId }: EssayAddress,
): Promise<unknown> {
  return tx
    .select()
    .from(quests)
    .where(eq(quests.id, questId))
    .for("update")
    .execute();
}

// An essay with one paragraph, in a quest that its owner shares with member.
async function sharedEssay(at: Date): Promise<{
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
    await saveParagraph(
      owner.id,
      address,
      { text: prose("river", FIRST_WORDS) },
      at,
    ),
  );
  return { owner, member, address, first };
}

describe("two saves of one essay", () => {
  test("keep both new paragraphs in order and earn each hundred words once", async () => {
    const at = new Date();
    const { owner, member, address, first } = await sharedEssay(at);
    const texts = [prose("flood", LATER_WORDS), prose("delta", LATER_WORDS)];

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockEssay(tx, address);
          await startWrites();
        },
        () => saveParagraph(owner.id, address, { text: texts[0] ?? "" }, at),
        () => saveParagraph(member.id, address, { text: texts[1] ?? "" }, at),
      ),
    ).resolves.toMatchObject([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: { kind: "saved" } },
    ]);

    await expect(
      getDb()
        .select({
          content: outlineNodes.content,
          position: outlineNodes.position,
        })
        .from(outlineNodes)
        .where(eq(outlineNodes.essayId, address.essayId))
        .orderBy(outlineNodes.position),
    ).resolves.toStrictEqual(
      [first.text, ...texts].map((content, position) => ({
        content,
        position,
      })),
    );
    expect((await readExperience(owner.id)).counts.writing).toBe(1);
    expect((await readExperience(member.id)).counts.writing).toBe(0);
  });

  test("that change the same paragraph keep the first and show the second a conflict", async () => {
    const { owner, member, address, first } = await sharedEssay(new Date());
    const { id, version } = first;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockEssay(tx, address);
          await startWrites();
        },
        () => saveParagraph(owner.id, address, { id, version, text: "Mine." }),
        () =>
          saveParagraph(member.id, address, { id, version, text: "Theirs." }),
      ),
    ).resolves.toMatchObject([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: { kind: "conflict" } },
    ]);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      nodes: [{ id, content: "Mine." }],
    });
  });
});

describe("a write that waits while its writer leaves the quest", () => {
  test.each([
    {
      change: "a paragraph",
      write: (user: User, address: EssayAddress) =>
        saveParagraph(user.id, address, { text: "Too late." }),
    },
    {
      change: "an outline change",
      write: (user: User, address: EssayAddress) =>
        changeOutline(user.id, address, {
          kind: "add",
          node: { kind: "section", name: "Too late" },
        }),
    },
  ])("saves nothing of $change", async ({ write }) => {
    const { owner, member, address, first } = await sharedEssay(new Date());

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockGrimoire(tx, address);
          await startWrites();
          await tx
            .delete(grimoireMembers)
            .where(
              and(
                eq(grimoireMembers.questId, address.questId),
                eq(grimoireMembers.userId, member.id),
              ),
            );
        },
        () => write(member, address),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "unavailable" } },
    ]);

    const { nodes } = await readEssayOutline(owner.id, address);

    expect(nodes.map(({ id }) => id)).toStrictEqual([first.id]);
  });
});

// An essay beside a Zotero List with one reference: a save that cites the
// reference, the list's removal, and the citations that are stored.
async function citingEssay(): Promise<{
  readonly address: EssayAddress;
  readonly save: () => Promise<ParagraphResult>;
  readonly removeList: () => Promise<"removed" | "missing">;
  readonly citations: () => Promise<unknown[]>;
}> {
  const owner = await testUser();
  const { questId, listId } = await zoteroGrimoire(owner, {
    items: [{ bib: bookBib("Austen, Jane", "Emma"), citation: "(Austen)" }],
  });
  const address = await testEssay(owner.id, questId, "Novels");
  const editor = await readParagraphEditor(owner.id, address, {});
  const reference = editor?.collections[0]?.references[0];
  requireTestCondition(
    reference !== undefined,
    "The reference was not imported",
  );
  const id = crypto.randomUUID();
  return {
    address,
    save: () =>
      saveParagraph(owner.id, address, {
        text: `Emma walks. ${citationMarker(id)}`,
        citations: [{ id, referenceId: reference.id, ownText: null }],
      }),
    removeList: () => removeZoteroPassage(owner.id, questId, listId),
    citations: () =>
      getDb()
        .select({
          referenceId: essayCitations.referenceId,
          defaultText: essayCitations.defaultText,
        })
        .from(essayCitations)
        .innerJoin(outlineNodes, eq(outlineNodes.id, essayCitations.nodeId))
        .where(eq(outlineNodes.essayId, address.essayId)),
  };
}

describe("a picked reference whose list is removed at the same time", () => {
  test("is unavailable to a save that waits for the removal", async () => {
    const { address, save, removeList, citations } = await citingEssay();

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockGrimoire(tx, address);
          await startWrites();
        },
        removeList,
        save,
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: "removed" },
      { status: "fulfilled", value: { kind: "reference-unavailable" } },
    ]);
    await expect(citations()).resolves.toStrictEqual([]);
  });

  test("stays cited by a save that the removal waits for", async () => {
    const { address, save, removeList, citations } = await citingEssay();

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          // The save holds the quest while it waits for its essay.
          await lockEssay(tx, address);
          await startWrites();
        },
        save,
        removeList,
      ),
    ).resolves.toMatchObject([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: "removed" },
    ]);
    await expect(citations()).resolves.toStrictEqual([
      { referenceId: null, defaultText: "Austen" },
    ]);
  });
});

describe("an essay's removal that fails", () => {
  test("answers with the failure's message and keeps the essay", async () => {
    spyOnErrorLog();
    const { owner, address, first } = await sharedEssay(new Date());
    await signIn(owner);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockEssay(tx, address);
          await startWrites();
          // Postgres stops the removal that waits for this transaction.
          await tx.execute(sql`
            select pg_cancel_backend(pid) from pg_stat_activity
            where pg_backend_pid() = any(pg_blocking_pids(pid))
          `);
        },
        () => removeEssayAction(address),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: userMessage("database-query-failed") },
    ]);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      nodes: [{ id: first.id }],
    });
  });
});
