// A grimoire's page and its header read what they show together: both ask
// readGrimoirePage the same question, which lets Next answer them from one
// statement. A cold page sends that statement and the session check. The
// exceptions send one more: a section whose passage is gone, and Zotero
// setup.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { headerBreadcrumbs } from "@/components/features/site/header-breadcrumbs.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { readGrimoirePage } from "@/server/db/features/grimoires/grimoire-page-reads.ts";
import { requireTestCondition } from "../../../../support/test-condition.ts";
import { readPassages } from "../../../../support/test-database/page-reads-test-kit.ts";
import { statementsOf } from "../../../../support/test-database/statement-test-kit.ts";
import { savedParagraph, testEssay } from "../../../essays/essay-test-kit.ts";
import { twoUsers } from "../../../test-database/two-users-test-kit.ts";

vi.mock(import("next/navigation"), async (importOriginal) => {
  const { useRouter } = await import("../../../components/router-test-kit.ts");
  return { ...(await importOriginal()), useRouter };
});
// The real read, which records its arguments.
vi.mock(
  import("@/server/db/features/grimoires/grimoire-page-reads.ts"),
  async (importOriginal) => {
    const original = await importOriginal();
    return {
      ...original,
      readGrimoirePage: vi.fn(original.readGrimoirePage),
    };
  },
);

// What a page sends: the session check and its read.
const PAGE_STATEMENTS = 2;

type Query = Readonly<Record<string, string>>;

interface OpenGrimoire {
  readonly user: User;
  readonly questId: GrimoireId;
  readonly tasks: string;
  readonly essay: string;
  readonly paragraph: string;
}

async function openGrimoire(): Promise<OpenGrimoire> {
  const { her, herData } = await twoUsers();
  const { id: questId } = await herData.quest("Fox den");
  const [tasks] = await readPassages(her.id, questId);
  requireTestCondition(tasks !== undefined, "The grimoire has no Tasks");
  const address = await testEssay(her.id, questId, "Rivers");
  const paragraph = savedParagraph(
    await saveParagraph(her.id, address, { text: "Water rose." }),
  );
  return {
    user: her,
    questId,
    tasks: tasks.id,
    essay: address.essayId,
    paragraph: paragraph.id,
  };
}

async function pageHtml(grimoireId: string, query: Query): Promise<string> {
  return renderToStaticMarkup(
    await GrimoirePage({
      params: Promise.resolve({ grimoireId }),
      searchParams: Promise.resolve(query),
    }),
  );
}

// The arguments of each read that work makes.
async function readsOf(work: () => Promise<unknown>): Promise<unknown[][]> {
  vi.mocked(readGrimoirePage).mockClear();
  await work();
  return vi.mocked(readGrimoirePage).mock.calls.map((each) => [...each]);
}

const ADDRESSES: [string, (open: OpenGrimoire) => Query][] = [
  ["Overview", (): Query => ({})],
  ["Members", (): Query => ({ section: "members" })],
  ["a malformed section", (): Query => ({ section: "nowhere" })],
  ["a list", ({ tasks }: OpenGrimoire): Query => ({ section: tasks })],
  ["an essay", ({ essay }: OpenGrimoire): Query => ({ section: essay })],
  [
    "a paragraph's editor",
    ({ essay, paragraph }: OpenGrimoire): Query => ({
      section: essay,
      paragraph,
    }),
  ],
  [
    "a new paragraph's editor",
    ({ essay, paragraph }: OpenGrimoire): Query => ({
      section: essay,
      after: paragraph,
    }),
  ],
  [
    "an essay's export",
    ({ essay, paragraph }: OpenGrimoire): Query => ({
      section: essay,
      paragraph,
      export: "1",
    }),
  ],
];

beforeEach(() => {
  vi.mocked(readGrimoirePage).mockClear();
});

describe("a grimoire's page and its header", () => {
  test.each(ADDRESSES)(
    "ask for %s with the same arguments, in one statement",
    async (_, queryFor) => {
      const open = await openGrimoire();
      const query = queryFor(open);
      const path = ["grimoires", open.questId];

      const pageReads = await readsOf(() => pageHtml(open.questId, query));
      const headerReads = await readsOf(() =>
        headerBreadcrumbs(open.user, path, query),
      );

      expect(pageReads).toHaveLength(1);
      expect(headerReads).toStrictEqual(pageReads);
      await expect(
        statementsOf(() => pageHtml(open.questId, query)),
      ).resolves.toHaveLength(PAGE_STATEMENTS);
      await expect(
        statementsOf(() => headerBreadcrumbs(open.user, path, query)),
      ).resolves.toHaveLength(1);
    },
  );

  test("a link to a missing passage opens Overview, with one more statement", async () => {
    const { user, questId } = await openGrimoire();
    const query = { section: crypto.randomUUID() };
    const path = ["grimoires", questId];

    const pageReads = await readsOf(() => pageHtml(questId, query));
    const headerReads = await readsOf(() =>
      headerBreadcrumbs(user, path, query),
    );

    expect(pageReads).toHaveLength(2);
    expect(headerReads).toStrictEqual(pageReads.slice(0, 1));
    await expect(
      statementsOf(() => pageHtml(questId, query)),
    ).resolves.toHaveLength(PAGE_STATEMENTS + 1);
    await expect(pageHtml(questId, query)).resolves.toBe(
      await pageHtml(questId, {}),
    );
  });

  test("the page with Zotero setup open takes one more statement than Overview", async () => {
    const { questId } = await openGrimoire();

    await expect(
      statementsOf(() => pageHtml(questId, { section: "zotero" })),
    ).resolves.toHaveLength(PAGE_STATEMENTS + 1);
  });

  test("a passage of a grimoire that isn't hers is not found, in one statement", async () => {
    const { user } = await openGrimoire();
    const { other, otherData } = await twoUsers();
    const { id: foreign } = await otherData.quest("Private den");
    const [tasks] = await readPassages(other.id, foreign);
    const view = { section: tasks?.id ?? "overview", citing: false } as const;

    const statements = await statementsOf(() =>
      expect(readGrimoirePage(user.id, foreign, view)).resolves.toBeUndefined(),
    );

    expect(statements).toHaveLength(1);
  });
});
