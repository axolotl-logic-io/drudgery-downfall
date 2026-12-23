// How many statements an essay change sends, in a small essay and in a
// larger one: one that locks and reads, and one that saves. A change that
// waited for another reads once more.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { CitationReference } from "@/domain/features/essays/citation.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  NodeId,
  OutlineChange,
} from "@/domain/features/essays/outline.ts";
import type {
  ParagraphView,
  ParagraphWrite,
} from "@/domain/features/essays/paragraph.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { readEssayOutline } from "../../support/test-database/page-reads-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { essayWithReferences } from "./citation-test-kit.ts";
import { inTurn, savedParagraph, sharedEssay } from "./essay-test-kit.ts";

// How many paragraphs the essay's section has.
const SMALL = 2;
const LARGE = 20;

interface SizedEssay {
  readonly user: UserId;
  readonly address: EssayAddress;
  readonly section: NodeId;
  readonly first: ParagraphView;
  readonly second: ParagraphView;
  readonly austen: CitationReference;
}

function pick(
  { id: referenceId }: CitationReference,
  ownText: string | null = null,
): NonNullable<ParagraphWrite["citations"]>[number] {
  return { id: crypto.randomUUID(), referenceId, ownText };
}

// An essay with one section, whose paragraphs have two citations each.
async function sizedEssay(size: number): Promise<SizedEssay> {
  const { owner, address, austen, morrison } = await essayWithReferences();
  const user = owner.id;
  await changeOutline(user, address, {
    kind: "add",
    node: { kind: "section", name: "Floods" },
  });
  const [section] = (await readEssayOutline(user, address)).nodes;
  requireTestCondition(section !== undefined, "The section was not added");
  const citations = [pick(austen), pick(morrison)];
  const text = `Water rose. ${citations.map(({ id }) => citationMarker(id)).join(" ")}`;
  const first = savedParagraph(
    await saveParagraph(user, address, {
      inside: section.id,
      text: Array.from({ length: size }, () => text).join("\n\n"),
      citations,
    }),
  );
  const { nodes } = await readEssayOutline(user, address);
  const [, other] = nodes.filter(({ kind }) => kind === "paragraph");
  requireTestCondition(other?.kind === "paragraph", "The text was not split");
  const second = { ...first, id: other.id, text: other.content, version: 0 };
  return { user, address, section: section.id, first, second, austen };
}

const OUTLINE_CHANGES: [string, (essay: SizedEssay) => OutlineChange][] = [
  [
    "adds a section",
    ({ section }: SizedEssay): OutlineChange => ({
      kind: "add",
      node: { kind: "section", name: "Droughts" },
      inside: section,
    }),
  ],
  [
    "renames a section",
    ({ section }: SizedEssay): OutlineChange => ({
      kind: "rename",
      id: section,
      name: "Rivers",
    }),
  ],
  [
    "moves a paragraph",
    ({ first }: SizedEssay): OutlineChange => ({
      kind: "move",
      id: first.id,
      to: { parentId: null },
    }),
  ],
  [
    "removes a section",
    ({ section }: SizedEssay): OutlineChange => ({
      kind: "remove",
      id: section,
    }),
  ],
];

const PARAGRAPH_SAVES: [string, (essay: SizedEssay) => ParagraphWrite][] = [
  [
    "adds a paragraph with a picked citation",
    ({ first, austen }: SizedEssay): ParagraphWrite => {
      const citation = pick(austen, "Austen 12");
      return {
        after: first.id,
        text: `It rained. ${citationMarker(citation.id)}`,
        citations: [citation],
      };
    },
  ],
  [
    "edits a paragraph and its citations",
    ({
      first: { id, version, text, citations },
      austen,
    }: SizedEssay): ParagraphWrite => {
      const picked = pick(austen);
      return {
        id,
        version,
        text: `More ${text} ${citationMarker(picked.id)}`,
        citations: [
          picked,
          ...citations.map((each) => ({ id: each.id, ownText: "Page 12" })),
        ],
      };
    },
  ],
  [
    "splits a paragraph",
    ({ first: { id, version, text } }: SizedEssay): ParagraphWrite => ({
      id,
      version,
      text: `It rained.\n\n${text}\n\nIt stopped.`,
    }),
  ],
  [
    "joins a paragraph to the one before",
    ({ second: { id, version, text } }: SizedEssay): ParagraphWrite => ({
      id,
      version,
      text,
      join: true,
    }),
  ],
  [
    "removes a paragraph",
    ({ first: { id, version } }: SizedEssay): ParagraphWrite => ({
      id,
      version,
      text: "",
    }),
  ],
];

describe.each([SMALL, LARGE])("in an essay of %i paragraphs", (size) => {
  test.each(OUTLINE_CHANGES)(
    "an outline change that %s takes two statements",
    async (_, change) => {
      const essay = await sizedEssay(size);

      const statements = await statementsOf(() =>
        expect(
          changeOutline(essay.user, essay.address, change(essay)),
        ).resolves.toMatchObject({ kind: "saved" }),
      );

      expect(statements).toHaveLength(2);
    },
  );

  test("an undo takes two statements", async () => {
    const { user, address, section } = await sizedEssay(size);
    await changeOutline(user, address, { kind: "remove", id: section });
    const [node] = await getDb()
      .select({ removal: outlineNodes.removal })
      .from(outlineNodes)
      .where(eq(outlineNodes.id, section));

    const statements = await statementsOf(() =>
      expect(
        changeOutline(user, address, {
          kind: "undo",
          id: section,
          removal: node?.removal ?? "",
        }),
      ).resolves.toStrictEqual({ kind: "saved" }),
    );

    expect(statements).toHaveLength(2);
  });

  test.each(PARAGRAPH_SAVES)(
    "a save that %s takes two statements",
    async (_, change) => {
      const essay = await sizedEssay(size);

      const statements = await statementsOf(() =>
        expect(
          saveParagraph(essay.user, essay.address, change(essay)),
        ).resolves.toMatchObject({ kind: "saved" }),
      );

      expect(statements).toHaveLength(2);
    },
  );

  test("a conflict takes one statement", async () => {
    const { user, address, first } = await sizedEssay(size);
    const { id, version, text } = first;
    await saveParagraph(user, address, { id, version, text: `More ${text}` });

    const statements = await statementsOf(() =>
      expect(
        saveParagraph(user, address, { id, version, text: "Stale." }),
      ).resolves.toMatchObject({ kind: "conflict" }),
    );

    expect(statements).toHaveLength(1);
  });
});

test("only a save that waited for another reads the outline twice", async () => {
  const { owner, member, address, first } = await sharedEssay("It rained.");
  const { id, version } = first;

  const statements = await statementsOf(() =>
    expect(
      inTurn(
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
