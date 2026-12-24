// The same site for each size of account: a grimoire with every passage kind,
// a Zotero grimoire, a fight and a running timer. Only the number of things in
// it, and how long their names are, differs.

import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import {
  PASSAGE_WORD_MAX,
  TASK_LINE_MAX,
} from "@/constants/features/passages/passages.ts";
import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
} from "@/constants/features/schedules/schedules.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { saveEssayNote } from "@/server/features/essays/essay-note-writes.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { savePassageSchedule } from "@/server/features/schedules/schedule-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import { requireTestCondition } from "../../../shared/condition-test-kit.ts";
import { GNOME } from "../../../shared/fight-view-test-kit.ts";
import { addMember } from "../../../shared/stored-members-test-kit.ts";
import {
  type TestData,
  testData,
  writeAndReadPassage,
} from "../../../shared/test-database/data-test-kit.ts";
import { startingPassages } from "../../../shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "../../../shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "../../../shared/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "../../../shared/zotero/zotero-test-kit.ts";
import { pinnedPassage } from "../shared/stored-passages-test-kit.ts";

interface SiteSize {
  readonly grimoires: number;
  readonly members: number;
  readonly passagesOfEachKind: number;
  readonly tasksInEachPassage: number;
  // What a name made of these words becomes, at most max characters long.
  readonly named: (words: string, max: number) => string;
}

function asWritten(words: string): string {
  return words;
}

// One word as long as a name may be, which a line can break only by force.
function longestWord(words: string, max: number): string {
  return words.replaceAll(" ", "").padEnd(max, "Unbroken");
}

type ItemSize = Pick<SiteSize, "named" | "tasksInEachPassage">;

interface SeededSite {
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
  named: asWritten,
};
const LARGE: SiteSize = {
  grimoires: 4,
  members: 3,
  passagesOfEachKind: 3,
  tasksInEachPassage: 4,
  named: asWritten,
};
const LONGEST_NAMES: SiteSize = {
  ...SMALL,
  members: 1,
  named: longestWord,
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

async function seedTallies(
  account: User,
  grimoire: GrimoireId,
  size: SiteSize,
): Promise<PassageId> {
  return await makeInTurn(size.passagesOfEachKind, async (index) => {
    const { id: passageId } = await pinnedPassage(account, grimoire, {
      type: "tally",
      name: size.named(`Counts ${index}`, PASSAGE_WORD_MAX),
    });
    await makeInTurn(size.tasksInEachPassage, async (number) => {
      const { passage } = await writeAndReadPassage(
        account.id,
        grimoire,
        passageId,
        { kind: "add", text: size.named(`Words ${number}`, TASK_LINE_MAX) },
      );
      const tally = passage?.tasks.at(-1);
      requireTestCondition(tally !== undefined, "The tally was not saved");
      await writeTallyDay(account.id, grimoire, { id: tally.id, amount: "5" });
    });
    return passageId;
  });
}

// Adds sections, notes and paragraphs, and answers the first paragraph.
async function fillEssay(
  account: User,
  address: EssayAddress,
  { tasksInEachPassage, named }: ItemSize,
): Promise<ParagraphView["id"]> {
  return await makeInTurn(tasksInEachPassage, async (number) => {
    await changeOutline(account.id, address, {
      kind: "add",
      node: {
        kind: "section",
        name: named(`Part ${number}`, PASSAGE_WORD_MAX),
      },
    });
    await saveEssayNote(
      account.id,
      address,
      undefined,
      named(`Note ${number}`, TASK_LINE_MAX),
    );
    const saved = await saveParagraph(account.id, address, {
      text: named("The river rose.", TASK_LINE_MAX),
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
): Promise<Pick<SeededSite, "essay" | "paragraph">> {
  return await makeInTurn(size.passagesOfEachKind, async (index) => {
    const { id: essay } = await pinnedPassage(account, grimoire, {
      type: "essay",
      name: size.named(`Floods ${index}`, PASSAGE_WORD_MAX),
    });
    const paragraph = await fillEssay(
      account,
      { grimoireId: grimoire, essayId: essay },
      size,
    );
    return { essay, paragraph };
  });
}

// Adds daily tasks to a passage, and a schedule for each.
async function fillTasks(
  account: User,
  address: PassageAddress,
  { tasksInEachPassage, named }: ItemSize,
): Promise<void> {
  const { grimoireId, passageId } = address;
  await makeInTurn(tasksInEachPassage, async (number) => {
    await writeAndReadPassage(account.id, grimoireId, passageId, {
      kind: "add",
      text: named(`Water the ferns ${number}`, TASK_LINE_MAX),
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
  Pick<SeededSite, "grimoire" | "tasks" | "tally" | "essay" | "paragraph">
> {
  await Promise.all(
    Array.from({ length: size.members }, async () => {
      const member = await testUser();
      await saveUserName(member.id, size.named("Mabel", USER_NAME_MAX));
      await addMember(account, grimoire, member);
    }),
  );
  const { tasks } = await startingPassages(account.id, grimoire);
  await fillTasks(account, { grimoireId: grimoire, passageId: tasks.id }, size);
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

async function seedSite(account: User, size: SiteSize): Promise<SeededSite> {
  const first = await makeInTurn(size.grimoires, async (index) => {
    const { id } = await testData(account).grimoire(
      size.named(`Fern garden ${index}`, GRIMOIRE_NAME_MAX),
    );
    return await fillGrimoire(account, id, size);
  });
  const zotero = await zoteroGrimoire(account, {
    items: Array.from({ length: size.tasksInEachPassage }, (_, index) => ({
      bib: bookBib("Roe", size.named(`Ferns ${index}`, TASK_LINE_MAX)),
    })),
    checkable: true,
  });
  await saveUserName(account.id, size.named("Dipper", USER_NAME_MAX));
  await seedFight(account, GNOME.id, new Date());
  await startCurrentTimer(account.id, TIMER, false);
  return {
    account,
    ...first,
    zoteroGrimoire: zotero.grimoireId,
    zoteroPassage: zotero.passageId,
  };
}

export type { SeededSite };
export {
  fillEssay,
  fillTasks,
  LARGE,
  LONGEST_NAMES,
  largeTestData,
  SMALL,
  seedSite,
};
