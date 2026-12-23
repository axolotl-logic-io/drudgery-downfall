// The same site for a small account and a large one: a grimoire with every
// passage kind, a Zotero grimoire, a fight and a running timer. Only the
// number of things in it differs.

import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
} from "@/constants/features/schedules/schedules.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type {
  NamedPassageSettings,
  PassageId,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { saveEssayNote } from "@/server/features/essays/essay-note-writes.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { savePassageSchedule } from "@/server/features/schedules/schedule-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import { GNOME } from "../support/fights-test-kit.ts";
import { addMember } from "../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import {
  savedPassage,
  type TestData,
  testData,
  writeAndReadPassage,
} from "../support/test-database/data-test-kit.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";
import { startingPassages } from "../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../support/test-database/user-test-kit.ts";
import { bookBib, zoteroGrimoire } from "../support/zotero/zotero-test-kit.ts";

interface SiteSize {
  readonly grimoires: number;
  readonly members: number;
  readonly passagesOfEachKind: number;
  readonly itemsInEachPassage: number;
}

interface BudgetSite {
  readonly account: User;
  readonly grimoire: GrimoireId;
  readonly tasks: PassageId;
  readonly tally: PassageId;
  readonly essay: PassageId;
  readonly paragraph: ParagraphView["id"];
  readonly zoteroGrimoire: GrimoireId;
  readonly zoteroPassage: PassageId;
}

const SMALL: SiteSize = {
  grimoires: 1,
  members: 0,
  passagesOfEachKind: 1,
  itemsInEachPassage: 1,
};
const LARGE: SiteSize = {
  grimoires: 4,
  members: 3,
  passagesOfEachKind: 3,
  itemsInEachPassage: 4,
};
const TIMER = { workMinutes: 50, breakMinutes: 10 };

// Makes count things in turn, because writes to one grimoire wait for each
// other. Answers the first.
async function makeInTurn<Made>(
  count: number,
  make: (index: number) => Promise<Made>,
): Promise<Made> {
  const [first] = await Array.fromAsync(
    { length: count },
    async (_, index) => ({ made: await make(index) }),
  );
  requireTestCondition(first !== undefined, "The seed makes at least one");
  return first.made;
}

async function pinnedPassage(
  account: User,
  grimoire: GrimoireId,
  settings: NamedPassageSettings,
): Promise<PassageId> {
  const passage = await savedPassage(account.id, grimoire, settings);
  await pinPassage(account.id, grimoire, passage.id, true);
  return passage.id;
}

async function seedTallies(
  account: User,
  grimoire: GrimoireId,
  size: SiteSize,
): Promise<PassageId> {
  return await makeInTurn(size.passagesOfEachKind, async (index) => {
    const passage = await pinnedPassage(account, grimoire, {
      type: "tally",
      name: `Counts ${index}`,
    });
    await makeInTurn(size.itemsInEachPassage, async (item) => {
      const { list } = await writeAndReadPassage(
        account.id,
        grimoire,
        passage,
        { kind: "add", text: `Words ${item}` },
      );
      const tally = list?.tasks.at(-1);
      requireTestCondition(tally !== undefined, "The tally was not saved");
      await writeTallyDay(account.id, grimoire, { id: tally.id, amount: "5" });
    });
    return passage;
  });
}

// Adds count sections, notes and paragraphs, and answers the first paragraph.
async function fillEssay(
  account: User,
  address: EssayAddress,
  count: number,
): Promise<ParagraphView["id"]> {
  return await makeInTurn(count, async (item) => {
    await changeOutline(account.id, address, {
      kind: "add",
      node: { kind: "section", name: `Part ${item}` },
    });
    await saveEssayNote(account.id, address, undefined, `Note ${item}`);
    const saved = await saveParagraph(account.id, address, {
      text: "The river rose.",
    });
    requireTestCondition(
      saved.kind === "saved" && saved.current !== undefined,
      "The paragraph was not saved",
    );
    return saved.current.id;
  });
}

async function seedEssays(
  account: User,
  grimoire: GrimoireId,
  size: SiteSize,
): Promise<Pick<BudgetSite, "essay" | "paragraph">> {
  return await makeInTurn(size.passagesOfEachKind, async (index) => {
    const essay = await pinnedPassage(account, grimoire, {
      type: "essay",
      name: `Floods ${index}`,
    });
    const paragraph = await fillEssay(
      account,
      { questId: grimoire, essayId: essay },
      size.itemsInEachPassage,
    );
    return { essay, paragraph };
  });
}

// Adds count daily tasks to a passage, and a schedule for each.
async function fillTasks(
  account: User,
  address: PassageAddress,
  count: number,
): Promise<void> {
  const { questId, listId } = address;
  await makeInTurn(count, async (item) => {
    await writeAndReadPassage(account.id, questId, listId, {
      kind: "add",
      text: `Water the ferns ${item}`,
      cadence: "daily",
    });
    await savePassageSchedule(account.id, address, {
      days: [...EVERY_DAY],
      startMinute: item,
      endMinute: LAST_CLOCK_MINUTE,
      color: 0,
    });
  });
}

// Gives a new grimoire its members, and passages of every kind.
async function fillGrimoire(
  account: User,
  grimoire: GrimoireId,
  size: SiteSize,
): Promise<
  Pick<BudgetSite, "grimoire" | "tasks" | "tally" | "essay" | "paragraph">
> {
  await Promise.all(
    Array.from({ length: size.members }, async () =>
      addMember(account, grimoire, await testUser()),
    ),
  );
  const { tasks } = await startingPassages(account.id, grimoire);
  await fillTasks(
    account,
    { questId: grimoire, listId: tasks.id },
    size.itemsInEachPassage,
  );
  return {
    grimoire,
    tasks: tasks.id,
    tally: await seedTallies(account, grimoire, size),
    ...(await seedEssays(account, grimoire, size)),
  };
}

// The account's test data, but with each new grimoire filled to LARGE.
function largeTestData(account: User): TestData {
  const data = testData(account);
  return {
    ...data,
    quest: async (...details): Promise<Grimoire> => {
      const grimoire = await data.quest(...details);
      await fillGrimoire(account, grimoire.id, LARGE);
      return grimoire;
    },
  };
}

async function seedBudgetSite(
  account: User,
  size: SiteSize,
): Promise<BudgetSite> {
  const first = await makeInTurn(size.grimoires, async (index) => {
    const { id } = await testData(account).quest(`Fern garden ${index}`);
    return await fillGrimoire(account, id, size);
  });
  const zotero = await zoteroGrimoire(account, {
    items: Array.from({ length: size.itemsInEachPassage }, (_, index) => ({
      bib: bookBib("Roe", `Ferns ${index}`),
    })),
    checkable: true,
  });
  await seedFight(account, GNOME.id, new Date());
  await startCurrentTimer(account.id, TIMER, false);
  return {
    account,
    ...first,
    zoteroGrimoire: zotero.questId,
    zoteroPassage: zotero.listId,
  };
}

export type { BudgetSite };
export { fillEssay, fillTasks, LARGE, largeTestData, SMALL, seedBudgetSite };
