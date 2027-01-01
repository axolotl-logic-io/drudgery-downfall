import { pinnedPassage } from "#tests/runners/playwright/shared/stored-passages-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import {
  type TestData,
  testData,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { seedSkirmish } from "#tests/shared/test-database/stored-skirmish-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { bookBib, zoteroGrimoire } from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { addEssayNote } from "@/server/features/essays/essay-note-writes.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import { USER_NAME_MAX } from "@/shared/constants/accounts.ts";
import { GRIMOIRE_NAME_MAX } from "@/shared/constants/grimoires.ts";
import { PASSAGE_WORD_MAX, TASK_LINE_MAX } from "@/shared/constants/passages.ts";

interface SiteSize {
  readonly grimoires: number;
  readonly members: number;
  readonly passagesOfEachKind: number;
  readonly tasksInEachPassage: number;
  readonly named: (words: string, max: number) => string;
}

function asWritten(words: string): string {
  return words;
}

function longestWord(words: string, max: number): string {
  return words.replaceAll(" ", "").padEnd(max, "Unbroken");
}

type ItemSize = Pick<SiteSize, "named" | "tasksInEachPassage">;

interface SeededSite {
  readonly account: User;
  /** Someone with a grimoire who isn't in a fight. */
  readonly resting: User;
  readonly grimoire: GrimoireId;
  readonly tasks: PassageId;
  readonly tally: PassageId;
  readonly essay: PassageId;
  readonly paragraph: ParagraphView["id"];
  readonly zoteroGrimoire: GrimoireId;
  readonly zoteroPassage: PassageId;
  /** The one that the account hosts. */
  readonly skirmish: SkirmishCode;
  /** One that the account has not joined. */
  readonly otherSkirmish: SkirmishCode;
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

async function makeInTurn<Made>(
  count: number,
  make: (index: number) => Promise<Made>,
): Promise<Made> {
  const [first] = await Array.fromAsync({ length: count }, async (_, index) => ({
    made: await make(index),
  }));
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
      const { passage } = await writeAndReadPassage(account.id, grimoire, passageId, {
        kind: "add",
        text: size.named(`Words ${number}`, TASK_LINE_MAX),
      });
      const tally = passage?.tasks.at(-1);
      requireTestCondition(tally !== undefined, "The tally was not saved");
      await writeTallyDay(account.id, grimoire, {
        kind: "increment",
        id: tally.id,
        amount: "5",
      });
    });
    return passageId;
  });
}

async function fillEssay(
  account: User,
  address: EssayAddress,
  { tasksInEachPassage, named }: ItemSize,
): Promise<ParagraphView["id"]> {
  return await makeInTurn(tasksInEachPassage, async (number) => {
    await changeOutline(account.id, address, {
      place: { kind: "end" },
      kind: "add",
      node: {
        kind: "section",
        name: named(`Part ${number}`, PASSAGE_WORD_MAX),
      },
    });
    await addEssayNote(account.id, address, named(`Note ${number}`, TASK_LINE_MAX));
    const saved = await saveParagraph(account.id, address, {
      place: { kind: "end" },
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
    const paragraph = await fillEssay(account, { grimoireId: grimoire, essayId: essay }, size);
    return { essay, paragraph };
  });
}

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
  });
}

async function fillGrimoire(
  account: User,
  grimoire: GrimoireId,
  size: SiteSize,
): Promise<Pick<SeededSite, "grimoire" | "tasks" | "tally" | "essay" | "paragraph">> {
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

async function seedSkirmishes(
  account: User,
  { members, named }: SiteSize,
): Promise<Pick<SeededSite, "skirmish" | "otherSkirmish">> {
  const grimoire = named("Lakeside", GRIMOIRE_NAME_MAX);
  const guests = await Array.fromAsync({ length: members }, async () => {
    const guest = await testUser();
    await saveUserName(guest.id, named("Mabel", USER_NAME_MAX));
    return guest;
  });
  return {
    skirmish: await seedSkirmish(account, { guests, grimoire }),
    otherSkirmish: await seedSkirmish(await testUser()),
  };
}

async function seedResting(size: SiteSize): Promise<User> {
  const resting = await testUser();
  await saveUserName(resting.id, size.named("Stan", USER_NAME_MAX));
  const { id } = await testData(resting).grimoire(size.named("Hollow", GRIMOIRE_NAME_MAX));
  await fillGrimoire(resting, id, size);
  await seedFight(resting, GNOME.id, daysFromNow(-2), { fledAt: daysFromNow(-1) });
  return resting;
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
  await startCurrentTimer(account.id, TIMER);
  return {
    account,
    resting: await seedResting(size),
    ...first,
    zoteroGrimoire: zotero.grimoireId,
    zoteroPassage: zotero.passageId,
    ...(await seedSkirmishes(account, size)),
  };
}

export type { SeededSite };
export { fillEssay, fillTasks, LARGE, LONGEST_NAMES, largeTestData, SMALL, seedSite };
