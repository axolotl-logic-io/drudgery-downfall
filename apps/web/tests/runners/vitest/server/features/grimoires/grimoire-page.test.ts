// A grimoire's page, its title and its header read what they show together: all
// ask readGrimoirePage the same question, which lets Next answer them from one
// statement. A cold page sends that statement and the session check. The
// exceptions send one more: a section whose passage is gone, and Zotero setup.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import GrimoirePage, {
  generateMetadata,
} from "@/app/grimoires/[grimoireId]/page.tsx";
import { headerBreadcrumbs } from "@/components/features/site/header-breadcrumbs.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { pageTitle } from "@/copy/shared/site.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { readGrimoirePage } from "@/server/features/grimoires/grimoire-page-reads.ts";
import { createGrimoire } from "../../../../../shared/create-grimoire-test-kit.ts";
import { addRemovedMember } from "../../../../../shared/stored-members-test-kit.ts";
import { startingPassages } from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { savedParagraph, testEssay } from "../../shared/essay-test-kit.ts";
import { isGrimoirePageNotFound } from "../../shared/missing-grimoire-test-kit.tsx";
import { statementsOf } from "../../shared/statement-test-kit.ts";
import { twoUsers } from "../../shared/two-users-test-kit.ts";

vi.mock(import("next/navigation"), async (importOriginal) => {
  const { useRouter } = await import("../../../shared/router-test-kit.ts");
  return { ...(await importOriginal()), useRouter };
});
// The real read, which records its arguments.
vi.mock(
  import("@/server/features/grimoires/grimoire-page-reads.ts"),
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
type Users = Awaited<ReturnType<typeof twoUsers>>;

interface OpenGrimoire {
  readonly user: User;
  readonly grimoireId: GrimoireId;
  readonly tasks: string;
  readonly essay: string;
  readonly paragraph: string;
}

async function openGrimoire(): Promise<OpenGrimoire> {
  const { her, herData } = await twoUsers();
  const { id: grimoireId } = await herData.grimoire("Fox den");
  const { tasks } = await startingPassages(her.id, grimoireId);
  const address = await testEssay(her.id, grimoireId, "Rivers");
  const paragraph = savedParagraph(
    await saveParagraph(her.id, address, { text: "Water rose." }),
  );
  return {
    user: her,
    grimoireId,
    tasks: tasks.id,
    essay: address.essayId,
    paragraph: paragraph.id,
  };
}

// The grimoire's page, as the signed-in user sees it.
async function pageHtml(
  grimoireId: string,
  query: Query = {},
): Promise<string> {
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
  ["a passage", ({ tasks }: OpenGrimoire): Query => ({ section: tasks })],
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
  test.for(ADDRESSES)(
    "ask for %s with the same arguments, in one statement",
    async ([, queryFor]) => {
      const open = await openGrimoire();
      const query = queryFor(open);
      const path = ["grimoires", open.grimoireId];

      const pageReads = await readsOf(() => pageHtml(open.grimoireId, query));
      const headerReads = await readsOf(() =>
        headerBreadcrumbs(open.user, path, query),
      );

      const titleReads = await readsOf(() =>
        generateMetadata({
          params: Promise.resolve({ grimoireId: open.grimoireId }),
          searchParams: Promise.resolve(query),
        }),
      );

      expect(pageReads).toHaveLength(1);
      expect(headerReads).toStrictEqual(pageReads);
      expect(titleReads).toStrictEqual(pageReads);
      await expect(
        statementsOf(() => pageHtml(open.grimoireId, query)),
      ).resolves.toHaveLength(PAGE_STATEMENTS);
      await expect(
        statementsOf(() => headerBreadcrumbs(open.user, path, query)),
      ).resolves.toHaveLength(1);
    },
  );

  test("a link to a missing passage opens Overview, with one more statement", async () => {
    const { user, grimoireId } = await openGrimoire();
    const query = { section: crypto.randomUUID() };
    const path = ["grimoires", grimoireId];

    const pageReads = await readsOf(() => pageHtml(grimoireId, query));
    const headerReads = await readsOf(() =>
      headerBreadcrumbs(user, path, query),
    );

    expect(pageReads).toHaveLength(2);
    expect(headerReads).toStrictEqual(pageReads.slice(0, 1));
    await expect(
      statementsOf(() => pageHtml(grimoireId, query)),
    ).resolves.toHaveLength(PAGE_STATEMENTS + 1);
    await expect(pageHtml(grimoireId, query)).resolves.toBe(
      await pageHtml(grimoireId, {}),
    );
  });

  test("the page with Zotero setup open takes one more statement than Overview", async () => {
    const { grimoireId } = await openGrimoire();

    await expect(
      statementsOf(() => pageHtml(grimoireId, { section: "zotero" })),
    ).resolves.toHaveLength(PAGE_STATEMENTS + 1);
  });

  test("a passage of a grimoire that isn't hers is not found, in one statement", async () => {
    const { user } = await openGrimoire();
    const { other, otherData } = await twoUsers();
    const { id: foreign } = await otherData.grimoire("Private den");
    const { tasks } = await startingPassages(other.id, foreign);
    const view = { section: tasks.id, citing: false } as const;

    const statements = await statementsOf(() =>
      expect(readGrimoirePage(user.id, foreign, view)).resolves.toBeUndefined(),
    );

    expect(statements).toHaveLength(1);
  });
});

async function titleOf(
  grimoireId: string,
  query: Query = {},
): Promise<unknown> {
  const { title } = await generateMetadata({
    params: Promise.resolve({ grimoireId }),
    searchParams: Promise.resolve(query),
  });
  return title;
}

describe("grimoire page", () => {
  test("the title names the grimoire, the passage it shows, or Members", async () => {
    const { her, herData } = await twoUsers();
    const { id } = await herData.grimoire("Fox den");
    const { tasks } = await startingPassages(her.id, id);

    await expect(titleOf(id)).resolves.toBe(pageTitle("Fox den"));
    await expect(titleOf(id, { section: tasks.id })).resolves.toBe(
      pageTitle(tasks.name),
    );
    await expect(titleOf(id, { section: "members" })).resolves.toBe(
      pageTitle(GRIMOIRE_MEMBERS_COPY.heading),
    );
  });

  test("the grimoire's starting context appears on Overview", async () => {
    const { her } = await twoUsers();
    const startingContext = "Learn more about foxes";
    const grimoire = await createGrimoire(
      her.id,
      GRIMOIRE_NAME.parse("Own fox"),
      {
        startingContext,
      },
    );

    const html = await pageHtml(grimoire.id);

    expect(html).toContain(startingContext);
  });
});

describe("opening a grimoire", () => {
  test.for([
    {
      name: "an unknown grimoire",
      idFor: (): Promise<string> => Promise.resolve(crypto.randomUUID()),
    },
    {
      name: "another user's grimoire",
      idFor: async ({ otherData }: Users): Promise<string> =>
        (await otherData.grimoire("Private den")).id,
    },
    {
      name: "a grimoire that the user was removed from",
      idFor: async ({ her, other, otherData }: Users): Promise<string> => {
        const { id } = await otherData.grimoire("Private den");
        await addRemovedMember(other, id, her);
        return id;
      },
    },
  ])("$name is not found", async ({ idFor }) => {
    const id = await idFor(await twoUsers());

    await expect(isGrimoirePageNotFound(id)).resolves.toBe(true);
    await expect(titleOf(id)).resolves.toBe(
      pageTitle(PROBLEMS_COPY.notFoundHeading),
    );
  });
});
