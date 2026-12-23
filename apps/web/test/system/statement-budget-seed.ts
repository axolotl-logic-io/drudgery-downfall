// The same site for a small account and a large one: a grimoire with every
// passage kind, a Zotero grimoire, a fight and a running timer. Only the
// number of things in it differs.

import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
} from "@/constants/features/schedules/schedules.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import type {
  NamedPassageSettings,
  PassageId,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { saveEssayNote } from "@/server/db/features/essays/essay-note-writes.ts";
import { changeOutline } from "@/server/db/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { pinPassage } from "@/server/db/features/passages/passage-pin-writes.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { savePassageSchedule } from "@/server/db/features/schedules/schedule-writes.ts";
import { incrementTally } from "@/server/db/features/tallies/tally-writes.ts";
import { startCurrentTimer } from "@/server/db/features/timer/current-timer-writes.ts";
import { GNOME } from "../support/fights-test-kit.ts";
import { addMember } from "../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import {
  testData,
  writeAndReadPassage,
} from "../support/test-database/data-test-kit.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";
import { readPassages } from "../support/test-database/page-reads-test-kit.ts";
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
  const passage = await savePassage(account.id, grimoire, settings);
  requireTestCondition(
    typeof passage === "object" && "id" in passage,
    `${settings.name} was not saved`,
  );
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
      await incrementTally(account.id, grimoire, { id: tally.id, amount: "5" });
    });
    return passage;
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
    const address = { questId: grimoire, essayId: essay };
    const paragraph = await makeInTurn(
      size.itemsInEachPassage,
      async (item) => {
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
      },
    );
    return { essay, paragraph };
  });
}

// The grimoire's own Tasks passage, with a schedule for each item.
async function seedTasks(
  account: User,
  grimoire: { readonly id: GrimoireId },
  size: SiteSize,
): Promise<PassageId> {
  const [tasks] = await readPassages(account.id, grimoire.id);
  requireTestCondition(tasks !== undefined, "The grimoire has no passage");
  await makeInTurn(size.itemsInEachPassage, async (item) => {
    await writeAndReadPassage(account.id, grimoire.id, tasks.id, {
      kind: "add",
      text: `Water the ferns ${item}`,
      cadence: "daily",
    });
    await savePassageSchedule(
      account.id,
      { questId: grimoire.id, listId: tasks.id },
      {
        days: [...EVERY_DAY],
        startMinute: item,
        endMinute: LAST_CLOCK_MINUTE,
        color: 0,
      },
    );
  });
  return tasks.id;
}

async function seedGrimoire(
  account: User,
  name: string,
  size: SiteSize,
): Promise<
  Pick<BudgetSite, "grimoire" | "tasks" | "tally" | "essay" | "paragraph">
> {
  const grimoire = await testData(account).quest(name);
  await Promise.all(
    Array.from({ length: size.members }, async () =>
      addMember(account, grimoire.id, await testUser()),
    ),
  );
  return {
    grimoire: grimoire.id,
    tasks: await seedTasks(account, grimoire, size),
    tally: await seedTallies(account, grimoire.id, size),
    ...(await seedEssays(account, grimoire.id, size)),
  };
}

async function seedBudgetSite(
  account: User,
  size: SiteSize,
): Promise<BudgetSite> {
  const first = await makeInTurn(size.grimoires, (index) =>
    seedGrimoire(account, `Fern garden ${index}`, size),
  );
  const zotero = await zoteroGrimoire(account, {
    items: Array.from({ length: size.itemsInEachPassage }, (_, index) => ({
      bib: bookBib("Roe", `Ferns ${index}`),
    })),
    tag: "read",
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
export { LARGE, SMALL, seedBudgetSite };
