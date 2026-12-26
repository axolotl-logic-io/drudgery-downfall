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
import type { LocalDate } from "@/domain/shared/local-date.ts";
import {
  isResting,
  secondsToRest,
} from "@/rules/features/grimoires/resting.ts";
import {
  MAX_MATCHES,
  readSearchRows,
  type SearchGrimoire,
  type SearchRow,
} from "@/server/features/grimoires/grimoire-search-rows.ts";
import { sharingOf } from "@/server/features/grimoires/grimoire-sharing.ts";
import { toPendingGrimoires } from "@/server/features/grimoires/pending-invitation-reads.ts";
import { keepReadToday } from "@/server/shared/db/grimoire-read-cache.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface GrimoireSearchPage extends GrimoireSearch {
  readonly pending: readonly PendingGrimoire[];
}

interface FoundPassage {
  readonly passage: Passage;
  readonly isNamed: boolean;
  readonly contents: Task[];
  readonly matches: TaskId[];
  readonly tallies: Tally[];
}

interface FoundGrimoire {
  readonly grimoire: GrimoireSearchGrimoire;
  readonly createdAt: Date;
  readonly lastActive: Date;
  readonly nextTaskNumber: number;
  readonly today: LocalDate;
  readonly resting: boolean;
  readonly secondsLeft: number;
  readonly passages: Map<PassageId, FoundPassage>;
}

function toFoundGrimoire(user: UserId, row: SearchGrimoire): FoundGrimoire {
  return {
    grimoire: {
      id: row.id,
      name: row.name,
      status: row.status,
      sharing: sharingOf(user, row),
    },
    createdAt: row.createdAt,
    lastActive: row.lastActive,
    nextTaskNumber: row.nextTaskNumber,
    today: row.today,
    resting: isResting(row, row.now),
    secondsLeft: Math.min(
      row.secondsLeft,
      secondsToRest(row, row.now) ?? row.secondsLeft,
    ),
    passages: new Map(),
  };
}

function addPassage(
  grimoire: FoundGrimoire,
  { passage, isNamed, task, isFound, days, sum }: SearchRow,
): void {
  if (passage === null) {
    return;
  }
  const found = grimoire.passages.get(passage.id) ?? {
    passage,
    isNamed: isNamed === true,
    contents: [],
    matches: [],
    tallies: [],
  };
  grimoire.passages.set(passage.id, found);
  if (task === null) {
    return;
  }
  found.contents.push(task);
  if (isFound === true) {
    found.matches.push(task.id);
  }
  if (passage.type === "tally") {
    found.tallies.push({
      id: task.id,
      passageId: passage.id,
      text: task.text,
      days: days ?? [],
      sum: sum ?? "0",
    });
  }
}

function foundGrimoires(
  user: UserId,
  rows: readonly SearchRow[],
): FoundGrimoire[] {
  const grimoires = new Map<GrimoireId, FoundGrimoire>();
  for (const row of rows) {
    const { grimoire } = row;
    if (grimoire === null) {
      continue;
    }
    const found = grimoires.get(grimoire.id) ?? toFoundGrimoire(user, grimoire);
    grimoires.set(grimoire.id, found);
    addPassage(found, row);
  }
  return [...grimoires.values()];
}

function moveChoices(grimoires: readonly FoundGrimoire[]): MoveGrimoire[] {
  return grimoires
    .toSorted(
      (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
    )
    .map(({ grimoire, nextTaskNumber, passages: found }) => ({
      id: grimoire.id,
      name: grimoire.name,
      active: grimoire.status === "active",
      sharing: grimoire.sharing,
      nextTaskNumber,
      passages: Array.from(found.values(), ({ passage }) => passage).filter(
        ({ type }) => LIST_PASSAGE_KIND.safeParse(type).success,
      ),
    }));
}

function passageMatches(grimoires: readonly FoundGrimoire[]): PassageMatch[] {
  const choices = moveChoices(grimoires);
  const all = grimoires.flatMap((found) => {
    const { grimoire, today } = found;
    const moveGrimoires = choices.filter(
      ({ id, active }) => active || id === grimoire.id,
    );
    return Array.from(
      found.passages.values(),
      ({ passage, isNamed, contents, matches, tallies }) => {
        const match: PassageMatch = {
          grimoire,
          passage,
          matches,
          contents,
          tallies: undefined,
          moveGrimoires: [],
        };
        if (matches.length === 0) {
          return { isNamed, match };
        }
        if (passage.type !== "tally") {
          return { isNamed, match: { ...match, moveGrimoires } };
        }
        const totals = { today, tallies };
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

function nameMatches(
  grimoires: readonly FoundGrimoire[],
  search: string,
): GrimoireNameMatch[] {
  const text = search.toLocaleLowerCase();
  return grimoires
    .filter(({ grimoire }) => grimoire.name.toLocaleLowerCase().includes(text))
    .toSorted(
      (left, right) => right.lastActive.getTime() - left.lastActive.getTime(),
    )
    .map(({ grimoire, resting }) => ({ grimoire, resting }));
}

async function searchGrimoires(
  user: UserId,
  search: string,
): Promise<GrimoireSearchPage> {
  "use cache";
  return await withAppErrors(
    "searchGrimoires",
    async () => {
      const rows = await readSearchRows(user, search);
      const grimoires = foundGrimoires(user, rows);
      const pending = toPendingGrimoires(rows);
      keepReadToday(
        user,
        grimoires.map(({ grimoire, secondsLeft }) => ({
          id: grimoire.id,
          secondsLeft,
        })),
        pending.map(({ grimoireId }) => grimoireId),
      );
      return {
        grimoires: nameMatches(grimoires, search),
        passages: passageMatches(grimoires),
        pending,
      };
    },
    user,
  );
}

export { searchGrimoires };
