import { describe, expect, test } from "vitest";
import { testEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { lifetimesOf } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import {
  savedPassage,
  testData,
} from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { SECONDS_PER_DAY } from "@/constants/shared/time.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { GrimoireView } from "@/domain/features/grimoires/grimoire-view.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { addEssayNote } from "@/server/features/essays/essay-note-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import {
  type GrimoirePage,
  readGrimoirePage,
} from "@/server/features/grimoires/grimoire-page-reads.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

const MANY = 6;

interface FullGrimoire {
  readonly owner: User;
  readonly grimoireId: GrimoireId;
  readonly tasks: PassageId;
  readonly tally: PassageId;
  readonly essay: EssayAddress;
  readonly zotero: PassageId;
}

function numbered(size: number): readonly string[] {
  return Array.from({ length: size }, (_, index) => `Fox ${index}`);
}

async function addTasks(
  { owner, grimoireId }: Pick<FullGrimoire, "owner" | "grimoireId">,
  passage: PassageId,
  texts: readonly string[],
): Promise<void> {
  const [text, ...rest] = texts;
  if (text === undefined) {
    return;
  }
  await writePassageContents(owner.id, grimoireId, passage, {
    kind: "add",
    text,
  });
  await addTasks({ owner, grimoireId }, passage, rest);
}

// A grimoire with a passage of every kind, each holding size things, and with
// size members and other grimoires of its owner.
async function fullGrimoire(size: number): Promise<FullGrimoire> {
  const owner = await testUser();
  const names = numbered(size);
  const { grimoireId, passageId: zotero } = await zoteroGrimoire(owner, {
    items: names.map((name) => ({
      bib: bookBib(name, "Emma"),
      citation: `(${name})`,
    })),
  });
  const { tasks } = await startingPassages(owner.id, grimoireId);
  const tally = await savedPassage(owner.id, grimoireId, {
    type: "tally",
    name: "Pages",
  });
  await addTasks({ owner, grimoireId }, tasks.id, names);
  await addTasks({ owner, grimoireId }, tally.id, names);
  const essay = await testEssay(owner.id, grimoireId, "Rivers");
  await saveParagraph(owner.id, essay, {
    place: { kind: "end" },
    text: names.join("\n\n"),
  });
  await Promise.all(names.map((text) => addEssayNote(owner.id, essay, text)));
  await Promise.all(
    names.map(async (name) => {
      await testData(owner).grimoire(name);
      await addMember(owner, grimoireId, await testUser());
    }),
  );
  return { owner, grimoireId, tasks: tasks.id, tally: tally.id, essay, zotero };
}

const VIEWS: [string, (full: FullGrimoire) => GrimoireView][] = [
  [
    "its Overview",
    (): GrimoireView => ({ section: "overview", citing: false }),
  ],
  ["its Members", (): GrimoireView => ({ section: "members", citing: false })],
  [
    "a task passage",
    ({ tasks }: FullGrimoire): GrimoireView => ({
      section: tasks,
      citing: false,
    }),
  ],
  [
    "a tally passage",
    ({ tally }: FullGrimoire): GrimoireView => ({
      section: tally,
      citing: false,
    }),
  ],
  [
    "an essay",
    ({ essay }: FullGrimoire): GrimoireView => ({
      section: essay.essayId,
      citing: false,
    }),
  ],
  [
    "a paragraph's editor",
    ({ essay }: FullGrimoire): GrimoireView => ({
      section: essay.essayId,
      citing: true,
    }),
  ],
  [
    "a Zotero passage",
    ({ zotero }: FullGrimoire): GrimoireView => ({
      section: zotero,
      citing: false,
    }),
  ],
];

// How many things the page's section holds.
function sizeOf(page: GrimoirePage | undefined): number | undefined {
  const section = page?.section;
  switch (section?.kind) {
    case "overview": {
      const content = section.folio.passages[0]?.content;
      return content?.kind === "list" ? content.contents.length : undefined;
    }
    case "members":
      return section.people.members.length;
    case "list":
      return section.contents.length;
    case "essay":
      return section.essay.notes.length;
    case "zotero":
      return section.zotero.references.length;
    default:
      return undefined;
  }
}

// Whether a read of the view is kept no longer than a day.
async function isKeptToMidnight(
  { owner, grimoireId }: FullGrimoire,
  view: GrimoireView,
): Promise<boolean> {
  const lifetimes = await lifetimesOf(() =>
    readGrimoirePage(owner.id, grimoireId, view),
  );
  return lifetimes.some(
    (each) =>
      typeof each === "object" &&
      each.expire !== undefined &&
      each.expire <= SECONDS_PER_DAY,
  );
}

describe("the read of a grimoire's page", () => {
  test.for(VIEWS)("shows all that %s holds", async ([, viewOf]) => {
    const full = await fullGrimoire(MANY);
    const page = await readGrimoirePage(
      full.owner.id,
      full.grimoireId,
      viewOf(full),
    );

    expect(sizeOf(page)).toBe(MANY);
  });

  test("is kept only to midnight when the section counts today", async () => {
    const full = await fullGrimoire(1);

    const kept = await Promise.all(
      VIEWS.map(([name, viewOf]) => [name, viewOf(full)] as const).map(
        async ([name, view]) => [name, await isKeptToMidnight(full, view)],
      ),
    );

    expect(Object.fromEntries(kept)).toStrictEqual({
      "its Overview": true,
      "its Members": false,
      "a task passage": true,
      "a tally passage": true,
      "an essay": true,
      "a paragraph's editor": true,
      "a Zotero passage": false,
    });
  });

  test("finds nothing for someone the grimoire isn't open to", async () => {
    const full = await fullGrimoire(1);
    const outsider = await testUser();

    await expect(
      Promise.all(
        VIEWS.map(([, viewOf]) =>
          readGrimoirePage(outsider.id, full.grimoireId, viewOf(full)),
        ),
      ),
    ).resolves.toStrictEqual(VIEWS.map(() => undefined));
  });

  test("shows no passage of another grimoire", async () => {
    const [full, other] = [await fullGrimoire(1), await fullGrimoire(1)];
    await addMember(other.owner, other.grimoireId, full.owner);

    const page = await readGrimoirePage(full.owner.id, full.grimoireId, {
      section: other.tasks,
      citing: false,
    });

    expect(page?.grimoire.id).toBe(full.grimoireId);
    expect(page?.section).toStrictEqual({ kind: "missing" });
  });

  test("sends nothing for a malformed id", async () => {
    const { id } = await testUser();

    const statements = await statementsOf(() =>
      expect(
        readGrimoirePage(id, "nowhere", { section: "overview", citing: false }),
      ).resolves.toBeUndefined(),
    );

    expect(statements).toStrictEqual([]);
  });
});

describe("the read of a grimoire", () => {
  test("her grimoire is found by its id in capitals", async () => {
    const { her, herData } = await twoUsers();
    const grimoire = await herData.grimoire("Low-poly fox");

    await expect(
      getGrimoire(her.id, grimoire.id.toUpperCase()),
    ).resolves.toStrictEqual(grimoire);
  });
});
