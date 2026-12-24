// Writes to one essay that meet each other, or a change to who may write or
// what they cite: the later one waits, and then acts on what it finds.
import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { ParagraphResult } from "@/domain/features/essays/paragraph.ts";
import {
  changeOutline,
  removeEssay,
} from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  essayCitations,
  outlineNodes,
} from "@/server/shared/db/tables/essays.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import { userMessage } from "@/util/shared/app-error.ts";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";
import {
  readEssayOutline,
  readParagraphEditor,
} from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "../../../../../shared/zotero/zotero-test-kit.ts";
import { spyOnErrorLog } from "../../shared/error-log-test-kit.ts";
import {
  lockEssay,
  sharedEssay,
  testEssay,
  writeInTurn,
} from "../../shared/essay-test-kit.ts";
import { readExperience } from "../../shared/experience-test-kit.ts";
import {
  inTurn,
  lockGrimoire,
  writeOnceRemoved,
  writeWhileHeld,
} from "../../shared/lock-test-kit.ts";
import { signIn } from "../../shared/session-test-kit.ts";
import { statementsOf } from "../../shared/statement-test-kit.ts";

// Under a hundred on its own; one more save of LATER_WORDS passes a hundred,
// and a second one doesn't reach the next.
const FIRST_WORDS = 30;
const LATER_WORDS = 80;

function prose(word: string, count: number): string {
  return `${word} `.repeat(count).trim();
}

describe("two saves of one essay", () => {
  test("keep both new paragraphs in order and earn each hundred words once", async () => {
    const at = new Date();
    const { owner, member, address, first } = await sharedEssay(
      prose("river", FIRST_WORDS),
      at,
    );
    const texts = [prose("flood", LATER_WORDS), prose("delta", LATER_WORDS)];

    await expect(
      writeInTurn(
        address,
        () => saveParagraph(owner.id, address, { text: texts[0] ?? "" }, at),
        () => saveParagraph(member.id, address, { text: texts[1] ?? "" }, at),
      ),
    ).resolves.toMatchObject([{ kind: "saved" }, { kind: "saved" }]);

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

  test("keep the first text of a paragraph that both change, and show the second a conflict", async () => {
    const { owner, member, address, first } = await sharedEssay(
      prose("river", FIRST_WORDS),
    );
    const { id, version } = first;

    await expect(
      writeInTurn(
        address,
        () => saveParagraph(owner.id, address, { id, version, text: "Mine." }),
        () =>
          saveParagraph(member.id, address, { id, version, text: "Theirs." }),
      ),
    ).resolves.toMatchObject([{ kind: "saved" }, { kind: "conflict" }]);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      nodes: [{ id, content: "Mine." }],
    });
  });
});

describe("a write that waits while its writer leaves the grimoire", () => {
  test.for([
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
    const { owner, member, address, first } = await sharedEssay(
      prose("river", FIRST_WORDS),
    );

    await expect(
      writeOnceRemoved(member.id, address.grimoireId, () =>
        write(member, address),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "unavailable" } },
    ]);

    const { nodes } = await readEssayOutline(owner.id, address);

    expect(nodes.map(({ id }) => id)).toStrictEqual([first.id]);
  });
});

// An essay beside a Zotero List with one reference: a save that cites the
// reference, the passage's removal, and the citations that are stored.
async function citingEssay(): Promise<{
  readonly address: EssayAddress;
  readonly save: () => Promise<ParagraphResult>;
  readonly removePassage: () => Promise<"removed" | "missing">;
  readonly citations: () => Promise<unknown[]>;
}> {
  const owner = await testUser();
  const { grimoireId, passageId } = await zoteroGrimoire(owner, {
    items: [{ bib: bookBib("Austen, Jane", "Emma"), citation: "(Austen)" }],
  });
  const address = await testEssay(owner.id, grimoireId, "Novels");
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
    removePassage: () => removeZoteroPassage(owner.id, grimoireId, passageId),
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

describe("a picked reference whose passage is removed at the same time", () => {
  test("is unavailable to a save that waits for the removal", async () => {
    const { address, save, removePassage, citations } = await citingEssay();

    await expect(
      inTurn((tx) => lockGrimoire(tx, address.grimoireId), removePassage, save),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: "removed" },
      { status: "fulfilled", value: { kind: "reference-unavailable" } },
    ]);
    await expect(citations()).resolves.toStrictEqual([]);
  });

  test("stays cited by a save that the removal waits for", async () => {
    const { address, save, removePassage, citations } = await citingEssay();

    // The save holds the grimoire while it waits for its essay.
    await expect(
      writeInTurn(address, save, removePassage),
    ).resolves.toMatchObject([{ kind: "saved" }, "removed"]);
    await expect(citations()).resolves.toStrictEqual([
      { referenceId: null, defaultText: "Austen" },
    ]);
  });
});

describe("an essay's removal that waits while its writer leaves the grimoire", () => {
  test("keeps the essay", async () => {
    const { owner, member, address, first } = await sharedEssay(
      prose("river", FIRST_WORDS),
    );

    await expect(
      writeOnceRemoved(member.id, address.grimoireId, () =>
        removeEssay(member.id, address),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      nodes: [{ id: first.id }],
    });
  });
});

describe("an essay's removal that fails", () => {
  test("answers with the failure's message and keeps the essay", async () => {
    spyOnErrorLog();
    const { owner, address, first } = await sharedEssay(
      prose("river", FIRST_WORDS),
    );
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
      {
        status: "fulfilled",
        value: { kind: "problem", text: userMessage("database-query-failed") },
      },
    ]);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      nodes: [{ id: first.id }],
    });
  });
});

describe("the statements of two saves of one essay", () => {
  test("only the save that waited for the other reads the outline twice", async () => {
    const { owner, member, address, first } = await sharedEssay("It rained.");
    const { id, version } = first;

    const statements = await statementsOf(() =>
      expect(
        writeInTurn(
          address,
          () =>
            saveParagraph(owner.id, address, { id, version, text: "Snow." }),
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
});
