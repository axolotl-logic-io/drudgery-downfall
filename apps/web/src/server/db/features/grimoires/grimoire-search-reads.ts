// The search across the user's grimoires. One statement reads all that its
// results show, and the quests and midnights that the kept read depends on.
import type {
  GrimoireNameMatch,
  GrimoireSearch,
  GrimoireSearchGrimoire,
  PassageMatch,
} from "@/domain/features/grimoires/grimoire-search.ts";
import type { PendingGrimoire } from "@/domain/features/grimoires/membership.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import {
  LIST_PASSAGE_KIND,
  type Passage,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type { Tally } from "@/domain/features/tallies/tally.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  MAX_MATCHES,
  readSearchRows,
  type SearchGrimoire,
  type SearchRow,
} from "@/server/db/features/grimoires/grimoire-search-rows.ts";
import { sharingOf } from "@/server/db/features/grimoires/grimoire-sharing.ts";
import { toPendingGrimoires } from "@/server/db/features/grimoires/pending-invitation-reads.ts";
import { toPassage } from "@/server/db/features/passages/passage-reads.ts";
import { toTask } from "@/server/db/features/passages/task-reads.ts";
import { TALLY_TOTAL_DAYS } from "@/server/db/features/tallies/tally-reads.ts";
import { keepReadToday } from "@/server/db/shared/grimoire-read-cache.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { isResting, secondsToRest } from "@/shared/rules/grimoires/resting.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

// What a search found, and the invitations that the page shows above it.
interface GrimoireSearchPage extends GrimoireSearch {
  readonly pending: readonly PendingGrimoire[];
}

// The page never searches for blank text.
const NOTHING_FOUND: GrimoireSearchPage = {
  grimoires: [],
  passages: [],
  pending: [],
};

interface FoundPassage {
  readonly list: Passage;
  readonly isNamed: boolean;
  readonly contents: Task[];
  readonly matches: TaskId[];
  readonly tallies: Tally[];
}

interface FoundGrimoire {
  readonly quest: GrimoireSearchGrimoire;
  readonly createdAt: Date;
  readonly lastActive: Date;
  readonly nextTaskNumber: number;
  readonly today: string;
  readonly resting: boolean;
  readonly secondsLeft: number;
  readonly passages: Map<PassageId, FoundPassage>;
}

function toFoundGrimoire(
  user: UserId,
  id: GrimoireId,
  row: SearchGrimoire,
): FoundGrimoire {
  return {
    quest: {
      id,
      name: row.name,
      life: row.life,
      status: row.status,
      sharing: sharingOf(user, row),
    },
    createdAt: row.createdAt,
    lastActive: row.lastActive,
    nextTaskNumber: row.nextTaskNumber,
    today: row.today,
    resting: isResting(row, row.now),
    // A grimoire that starts to rest before midnight changes the read then.
    secondsLeft: Math.min(
      row.secondsLeft,
      secondsToRest(row, row.now) ?? row.secondsLeft,
    ),
    passages: new Map(),
  };
}

function addPassage(
  grimoire: FoundGrimoire,
  { list: passage, isNamed, task: item, isFound, days, sum }: SearchRow,
): void {
  if (passage === null) {
    return;
  }
  const list = toPassage(passage);
  const found = grimoire.passages.get(list.id) ?? {
    list,
    isNamed: isNamed === true,
    contents: [],
    matches: [],
    tallies: [],
  };
  grimoire.passages.set(list.id, found);
  if (item === null) {
    return;
  }
  const task = toTask(item);
  found.contents.push(task);
  if (isFound === true) {
    found.matches.push(task.id);
  }
  if (list.type === "tally") {
    found.tallies.push({
      id: task.id,
      listId: list.id,
      text: task.text,
      days: TALLY_TOTAL_DAYS.parse(days ?? []),
      sum: sum ?? "0",
    });
  }
}

// Every grimoire open to the user, oldest first, with the passages read.
function foundGrimoires(
  user: UserId,
  rows: readonly SearchRow[],
): FoundGrimoire[] {
  const grimoires = new Map<GrimoireId, FoundGrimoire>();
  for (const row of rows) {
    const id = parseGrimoireId(row.quest?.id ?? "");
    if (row.quest === null || id === undefined) {
      continue;
    }
    const grimoire = grimoires.get(id) ?? toFoundGrimoire(user, id, row.quest);
    grimoires.set(id, grimoire);
    addPassage(grimoire, row);
  }
  return [...grimoires.values()];
}

// The grimoires that a task can move to, newest first, as the move dialogs
// list them.
function moveChoices(grimoires: readonly FoundGrimoire[]): MoveGrimoire[] {
  return grimoires
    .toSorted(
      (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
    )
    .map(({ quest, nextTaskNumber, passages: found }) => ({
      id: quest.id,
      name: quest.name,
      active: quest.status === "active",
      sharing: quest.sharing,
      nextTaskNumber,
      passages: Array.from(found.values(), ({ list }) => list).filter(
        ({ type }) => LIST_PASSAGE_KIND.safeParse(type).success,
      ),
    }));
}

function passageMatches(grimoires: readonly FoundGrimoire[]): PassageMatch[] {
  const choices = moveChoices(grimoires);
  const all = grimoires.flatMap((grimoire) => {
    const { quest, today } = grimoire;
    // A task can move within its own grimoire, whatever its status, and to
    // the Active ones.
    const moveGrimoires = choices.filter(
      ({ id, active }) => active || id === quest.id,
    );
    return Array.from(
      grimoire.passages.values(),
      ({ list, isNamed, contents, matches, tallies }) => {
        const match: PassageMatch = {
          quest,
          list,
          matches,
          contents,
          tallies: undefined,
          moveGrimoires: [],
        };
        if (matches.length === 0) {
          return { isNamed, match };
        }
        if (list.type !== "tally") {
          return { isNamed, match: { ...match, moveGrimoires } };
        }
        const { id, name } = quest;
        const totals = { quest: { id, name }, today, tallies };
        return { isNamed, match: { ...match, moveGrimoires, tallies: totals } };
      },
    );
  });
  const named = all.filter(({ isNamed }) => isNamed).slice(0, MAX_MATCHES);
  const shown = new Set(named);
  const others = all.filter(
    (each) => !shown.has(each) && each.match.matches.length > 0,
  );
  return [...named, ...others].map(({ match }) => match);
}

// The newest activity first, as All grimoires lists them.
function nameMatches(
  grimoires: readonly FoundGrimoire[],
  search: string,
): GrimoireNameMatch[] {
  const text = search.toLocaleLowerCase();
  return grimoires
    .filter(({ quest }) => quest.name.toLocaleLowerCase().includes(text))
    .toSorted(
      (left, right) => right.lastActive.getTime() - left.lastActive.getTime(),
    )
    .map(({ quest, resting }) => ({ quest, resting }));
}

// Finds grimoire names, passage names and task text across the grimoires open
// to the user. Passages are in grimoire and passage order.
async function searchGrimoires(
  user: UserId,
  query: string,
): Promise<GrimoireSearchPage> {
  "use cache";
  const search = query.trim();
  if (search === "") {
    return NOTHING_FOUND;
  }
  return await withAppErrors("searchGrimoires", async () => {
    const rows = await readSearchRows(user, search);
    const grimoires = foundGrimoires(user, rows);
    const pending = toPendingGrimoires(rows);
    keepReadToday(
      user,
      grimoires.map(({ quest, secondsLeft }) => ({
        id: quest.id,
        secondsLeft,
      })),
      pending.map(({ questId }) => questId),
    );
    return {
      grimoires: nameMatches(grimoires, search),
      passages: passageMatches(grimoires),
      pending,
    };
  });
}

export { searchGrimoires };
