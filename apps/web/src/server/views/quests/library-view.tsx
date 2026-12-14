import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/quests/membership-actions.ts";
import { requireUser } from "@/auth/current-user.ts";
import { Library } from "@/components/library/library.tsx";
import {
  type LibraryEntry,
  type LibraryFolio,
  type LibraryMatch,
  NO_MOVE_QUESTS,
} from "@/components/library/library-data.ts";
import { PendingQuests } from "@/components/pending-quests.tsx";
import {
  PageWorkspace,
  WorkspaceContent,
} from "@/components/ui/page-workspace.tsx";
import type { QuestId, UserId } from "@/ids.ts";
import { readLibraryPins } from "@/library/library-pin-reads.ts";
import {
  countLibrarySpells,
  type LibrarySearch,
  searchLibrary,
} from "@/library/library-search-store.ts";
import { readQuestToday } from "@/lists/date-store.ts";
import type { ListId } from "@/lists/list.ts";
import { type MoveQuest, readMoveQuests } from "@/lists/list-move-choices.ts";
import { readListPins } from "@/lists/list-pin-store.ts";
import { readLists, readQuestList } from "@/lists/list-store.ts";
import { listPendingQuests } from "@/quests/membership-store.ts";
import {
  type QuestEntry,
  readLibraryTime,
  readQuestEntries,
} from "@/quests/quest-index-store.ts";
import { readQuestTallies } from "@/tallies/tally-store.ts";
import { LIBRARY_COPY } from "@/ui/copy/library.ts";
import { folioList } from "./folio-list.ts";

const DAY_MS = 86_400_000;
const RESTING_DAYS = 30;
const DAYS_IN_WEEK = 7;
const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function libraryEntry(entry: QuestEntry, now: Date): LibraryEntry {
  const days = Math.max(
    0,
    Math.floor((now.getTime() - entry.lastActive.getTime()) / DAY_MS),
  );
  let activity = RELATIVE.format(-days, "day");
  if (days === 0) {
    activity = LIBRARY_COPY.today;
  } else if (days === DAYS_IN_WEEK) {
    activity = LIBRARY_COPY.lastWeek;
  }
  return {
    ...entry,
    activity,
    resting: entry.quest.status === "active" && days >= RESTING_DAYS,
  };
}

// Read only when the condition holds; otherwise there is nothing to read.
async function readWhen<T>(
  condition: boolean,
  read: () => Promise<T>,
): Promise<T | undefined> {
  if (!condition) {
    return undefined;
  }
  return await read();
}

async function readFolio(user: UserId, id: QuestId): Promise<LibraryFolio> {
  const [lists, pins, today] = await Promise.all([
    readLists(user, id),
    readListPins(user, id),
    readQuestToday(user, id),
  ]);
  const [folios, tallies] = await Promise.all([
    Promise.all(lists.map((list) => folioList(user, id, list))),
    readWhen(
      lists.some(({ type }) => type === "tally"),
      async () => await readQuestTallies(user, id),
    ),
  ]);
  return {
    id,
    lists: folios,
    defaultLists: pins.map((pin) => pin.id),
    today,
    tallies,
  };
}

function readMatches(
  user: UserId,
  { passages, spells }: LibrarySearch,
): Promise<LibraryMatch[]> {
  const groups = new Map<
    ListId,
    {
      readonly quest: LibraryMatch["quest"];
      readonly passage: LibraryMatch["passage"];
      readonly ids: LibraryMatch["matches"][number][];
      readonly type: LibrarySearch["spells"][number]["type"] | undefined;
    }
  >();
  for (const passage of passages) {
    groups.set(passage.id, {
      quest: passage.quest,
      passage,
      ids: [],
      type: undefined,
    });
  }
  for (const spell of spells) {
    const previous = groups.get(spell.list.id);
    if (previous === undefined) {
      groups.set(spell.list.id, {
        quest: spell.quest,
        passage: undefined,
        ids: [spell.id],
        type: spell.type,
      });
    } else {
      previous.ids.push(spell.id);
      groups.set(spell.list.id, { ...previous, type: spell.type });
    }
  }
  const destinations = new Map<QuestId, Promise<MoveQuest[]>>();
  return Promise.all(
    Array.from(
      groups,
      async ([
        listId,
        { quest, passage, ids, type },
      ]): Promise<LibraryMatch> => {
        let choices = destinations.get(quest.id);
        if (ids.length > 0 && choices === undefined) {
          choices = readMoveQuests(user, quest.id);
          destinations.set(quest.id, choices);
        }
        const [list, today, tallies, moveQuests] = await Promise.all([
          ids.length > 0 && readQuestList(user, quest.id, listId),
          readWhen(
            type === "date",
            async () => await readQuestToday(user, quest.id),
          ),
          readWhen(
            type === "tally",
            async () => await readQuestTallies(user, quest.id),
          ),
          choices,
        ]);
        let folio: LibraryMatch["folio"];
        if (list) {
          folio = await folioList(user, quest.id, list);
        }
        return {
          quest,
          listId,
          passage,
          folio,
          matches: ids,
          today,
          tallies,
          moveQuests: moveQuests ?? NO_MOVE_QUESTS,
        };
      },
    ),
  );
}

function first(value: string | readonly string[] | undefined): string {
  if (typeof value === "string") {
    return value;
  }
  return value?.[0] ?? "";
}

async function LibraryView({
  searchParams,
}: PageProps<"/quests">): Promise<JSX.Element> {
  const [{ q }, user] = await Promise.all([searchParams, requireUser()]);
  const query = first(q).trim();
  const [entries, pending, count, pins, found, now] = await Promise.all([
    readQuestEntries(user.id),
    listPendingQuests(user.id),
    countLibrarySpells(user.id),
    readLibraryPins(user.id),
    searchLibrary(user.id, query),
    readLibraryTime(user.id),
  ]);
  const [folios, matches] = await Promise.all([
    Promise.all(pins.map(({ id }) => readFolio(user.id, id))),
    readMatches(user.id, found),
  ]);
  return (
    <PageWorkspace>
      <WorkspaceContent>
        <PendingQuests answer={answerInvitationAction} quests={pending} />
        <Library
          needsLife={
            !entries.some(
              ({ quest }) => quest.life && quest.sharing.kind !== "joined",
            )
          }
          entries={entries.map((entry) => libraryEntry(entry, now))}
          spellCount={count}
          pins={pins}
          folios={folios}
          query={query}
          matches={matches}
        />
      </WorkspaceContent>
    </PageWorkspace>
  );
}

export { LibraryView };
