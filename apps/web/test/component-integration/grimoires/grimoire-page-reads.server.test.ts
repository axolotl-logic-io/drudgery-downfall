// The read of a grimoire's page: one statement for each kind of section,
// however much the section holds, that shows nothing of another grimoire
// and is kept no longer than what it counts.
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { GrimoireView } from "@/domain/features/grimoires/grimoire-view.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { saveEssayNote } from "@/server/db/features/essays/essay-note-writes.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import {
  type GrimoirePage,
  readGrimoirePage,
} from "@/server/db/features/grimoires/grimoire-page-reads.ts";
import { readActiveGrimoires } from "@/server/db/features/passages/passage-move-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "../../support/zotero/zotero-test-kit.ts";
import { testEssay } from "../essays/essay-test-kit.ts";
import { lifetimesOf } from "../test-database/read-cache-test-kit.ts";

const MANY = 6;
const SECONDS_IN_A_DAY = 86_400;

interface FullGrimoire {
  readonly owner: User;
  readonly questId: GrimoireId;
  readonly tasks: PassageId;
  readonly tally: PassageId;
  readonly essay: EssayAddress;
  readonly zotero: PassageId;
}

function numbered(size: number): readonly string[] {
  return Array.from({ length: size }, (_, index) => `Fox ${index}`);
}

async function addItems(
  { owner, questId }: Pick<FullGrimoire, "owner" | "questId">,
  list: PassageId,
  texts: readonly string[],
): Promise<void> {
  const [text, ...rest] = texts;
  if (text === undefined) {
    return;
  }
  await writePassageContents(owner.id, questId, list, { kind: "add", text });
  await addItems({ owner, questId }, list, rest);
}

// A grimoire with a passage of every kind, each holding size things, and with
// size members and other grimoires of its owner.
async function fullGrimoire(size: number): Promise<FullGrimoire> {
  const owner = await testUser();
  const names = numbered(size);
  const { questId, listId: zotero } = await zoteroGrimoire(owner, {
    items: names.map((name) => ({
      bib: bookBib(name, "Emma"),
      citation: `(${name})`,
    })),
  });
  const [tasks] = await readPassages(owner.id, questId);
  const tally = await savePassage(owner.id, questId, {
    type: "tally",
    name: "Pages",
  });
  requireTestCondition(
    tasks !== undefined && typeof tally === "object" && "id" in tally,
    "The passages were not added",
  );
  await addItems({ owner, questId }, tasks.id, names);
  await addItems({ owner, questId }, tally.id, names);
  const essay = await testEssay(owner.id, questId, "Rivers");
  await saveParagraph(owner.id, essay, { text: names.join("\n\n") });
  await Promise.all(
    names.map((text) => saveEssayNote(owner.id, essay, undefined, text)),
  );
  await Promise.all(
    names.map(async (name) => {
      await testData(owner).quest(name);
      await addMember(owner, questId, await testUser());
    }),
  );
  return { owner, questId, tasks: tasks.id, tally: tally.id, essay, zotero };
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
    case "overview":
      return section.folio.passages[0]?.contents.length;
    case "members":
      return section.people?.members.length;
    case "list":
      return section.contents.length;
    case "essay":
      return section.essay.notes.length;
    case "zotero":
      return section.zotero?.references.length;
    default:
      return undefined;
  }
}

// Whether a read of the view is kept no longer than a day.
async function isKeptToMidnight(
  { owner, questId }: FullGrimoire,
  view: GrimoireView,
): Promise<boolean> {
  const lifetimes = await lifetimesOf(() =>
    readGrimoirePage(owner.id, questId, view),
  );
  return lifetimes.some(
    (each) =>
      typeof each === "object" &&
      each.expire !== undefined &&
      each.expire <= SECONDS_IN_A_DAY,
  );
}

describe("the read of a grimoire's page", () => {
  test.each(VIEWS)(
    "takes one statement for %s, however much it holds",
    async (_, viewOf) => {
      async function expectOneStatement(size: number): Promise<void> {
        const full = await fullGrimoire(size);
        let page: GrimoirePage | undefined;
        const statements = await statementsOf(async () => {
          page = await readGrimoirePage(
            full.owner.id,
            full.questId,
            viewOf(full),
          );
        });

        expect(statements).toHaveLength(1);
        expect(sizeOf(page)).toBe(size);
      }

      await expectOneStatement(1);
      await expectOneStatement(MANY);
    },
  );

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
          readGrimoirePage(outsider.id, full.questId, viewOf(full)),
        ),
      ),
    ).resolves.toStrictEqual(VIEWS.map(() => undefined));
  });

  test("shows no passage of another grimoire", async () => {
    const [full, other] = [await fullGrimoire(1), await fullGrimoire(1)];
    await addMember(other.owner, other.questId, full.owner);

    const page = await readGrimoirePage(full.owner.id, full.questId, {
      section: other.tasks,
      citing: false,
    });

    expect(page?.grimoire.id).toBe(full.questId);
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

test("the grimoires to add to take one statement, however many there are", async () => {
  const user = await testUser();
  async function read(): Promise<unknown> {
    return await readActiveGrimoires(user.id);
  }
  await testData(user).quest("Fox den");
  await expect(statementsOf(read)).resolves.toHaveLength(1);

  await Promise.all(numbered(MANY).map((name) => testData(user).quest(name)));

  await expect(statementsOf(read)).resolves.toHaveLength(1);
});
