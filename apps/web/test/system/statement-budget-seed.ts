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
  readonly tasksInEachPassage: number;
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
  tasksInEachPassage: 1,
};
const LARGE: SiteSize = {
  grimoires: 4,
  members: 3,
  passagesOfEachKind: 3,
  tasksInEachPassage: 4,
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
    const passageId = await pinnedPassage(account, grimoire, {
      type: "tally",
      name: `Counts ${index}`,
    });
    await makeInTurn(size.tasksInEachPassage, async (number) => {
      const { passage } = await writeAndReadPassage(
        account.id,
        grimoire,
        passageId,
        { kind: "add", text: `Words ${number}` },
      );
      const tally = passage?.tasks.at(-1);
      requireTestCondition(tally !== undefined, "The tally was not saved");
      await writeTallyDay(account.id, grimoire, { id: tally.id, amount: "5" });
    });
    return passageId;
  });
}

// Adds count sections, notes and paragraphs, and answers the first paragraph.
async function fillEssay(
  account: User,
  address: EssayAddress,
  count: number,
): Promise<ParagraphView["id"]> {
  return await makeInTurn(count, async (number) => {
    await changeOutline(account.id, address, {
      kind: "add",
      node: { kind: "section", name: `Part ${number}` },
    });
    await saveEssayNote(account.id, address, undefined, `Note ${number}`);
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
      { grimoireId: grimoire, essayId: essay },
      size.tasksInEachPassage,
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
  const { grimoireId, passageId } = address;
  await makeInTurn(count, async (number) => {
    await writeAndReadPassage(account.id, grimoireId, passageId, {
      kind: "add",
      text: `Water the ferns ${number}`,
      cadence: "daily",
    });
    await savePassageSchedule(account.id, address, {
      days: [...EVERY_DAY],
      startMinute: number,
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
    { grimoireId: grimoire, passageId: tasks.id },
    size.tasksInEachPassage,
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
    grimoire: async (...details): Promise<Grimoire> => {
      const grimoire = await data.grimoire(...details);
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
    const { id } = await testData(account).grimoire(`Fern garden ${index}`);
    return await fillGrimoire(account, id, size);
  });
  const zotero = await zoteroGrimoire(account, {
    items: Array.from({ length: size.tasksInEachPassage }, (_, index) => ({
      bib: bookBib("Roe", `Ferns ${index}`),
    })),
    checkable: true,
  });
  await seedFight(account, GNOME.id, new Date());
  await startCurrentTimer(account.id, TIMER, false);
  return {
    account,
    ...first,
    zoteroGrimoire: zotero.grimoireId,
    zoteroPassage: zotero.passageId,
  };
}

export type { BudgetSite };
export { fillEssay, fillTasks, LARGE, largeTestData, SMALL, seedBudgetSite };
