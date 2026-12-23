// Adds a passage to a quest, and changes one's settings: its name, its kind,
// its word goal and the quest it is in. Each takes two statements: the locks,
// and then one that checks and saves everything.
import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import {
  type NamedPassageSettings,
  PASSAGE_ID,
  PASSAGE_KIND,
  type Passage,
  type PassageId,
  type PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { openGrimoire } from "@/server/features/experience/check-off-parts.ts";
import {
  destinationGrimoire,
  isLocked,
  lockAndRelocate,
  lockRelocation,
  movingItems,
  relocatedItems,
} from "@/server/features/passages/passage-moves.ts";
import {
  type NameConflict,
  nameConflict,
} from "@/server/features/zotero/zotero-passage-names.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

interface PassageEdit {
  readonly listId?: PassageId | undefined;
  readonly destination?: GrimoireId | undefined;
}

// Who saves a passage, the quest it is in, and the quest it goes to, which is
// the same one unless it moves.
interface PassageSave {
  readonly user: UserId;
  readonly questId: GrimoireId;
  readonly destination: GrimoireId;
}

const SAVED_PASSAGE = z.object({
  id: PASSAGE_ID,
  name: z.string(),
  type: PASSAGE_KIND,
  position: z.number(),
  version: z.number(),
});

// The columns of the saved list, for SAVED_PASSAGE.
const SAVED_COLUMNS: SQL = sql`id, name, type, position, version`;

type SavedPassage = Passage | PassageNameConflict | "missing";

// What a statement that saves a passage answers: a name that is taken, or the
// passage it saved. No row when a quest or the passage isn't open to the user.
interface SavedRow {
  readonly conflict: NameConflict | null;
  readonly passage: unknown;
}

function savedPassage(row: SavedRow | undefined): SavedPassage {
  if (row === undefined) {
    return "missing";
  }
  if (row.conflict !== null) {
    return { kind: "name-taken", ...row.conflict };
  }
  if (row.passage === null) {
    return "missing";
  }
  return SAVED_PASSAGE.parse(row.passage);
}

// Where a list goes in the quest it arrives in: last, and pinned when it is
// the quest's first. The quest's row is in the part named quest.
function arrival(quest: SQL): SQL {
  return sql`(
    select
      coalesce(max(position) + 1, 0) as position,
      case when max(position) is null then 0 end as pinned_position
    from lists where quest_id = (select id from ${quest})
  )`;
}

async function addPassage(
  tx: Transaction,
  { user, questId }: PassageSave,
  { name, type, wordGoal }: NamedPassageSettings,
): Promise<SavedPassage> {
  if ((await lockGrimoires(tx, user, [questId])) === "missing") {
    return "missing";
  }
  const isEssay = type === "essay";
  let essayWordGoal: number | null = null;
  if (isEssay) {
    essayWordGoal = wordGoal ?? null;
  }
  const { rows } = await tx.execute<{
    conflict: NameConflict | null;
    passage: unknown;
  }>(sql`
    with open_quest as (${openGrimoire(user, questId)}),
    conflict as ${nameConflict(tx, questId, name)},
    passage as (
      insert into lists (
        quest_id, name, type, essay_word_goal, position, pinned_position
      )
      select
        open_quest.id, ${name}, ${type}, ${essayWordGoal}::integer,
        place.position, place.pinned_position
      from open_quest cross join ${arrival(sql`open_quest`)} as place
      where not exists (select from conflict)
      returning quest_id, ${SAVED_COLUMNS}
    ),
    adding as (
      insert into events (user_id, event, quest_id, source)
      select ${user}::uuid, 'adding', quest_id, id::text
      from passage where ${isEssay}::boolean
    )
    select
      (select to_json(conflict) from conflict) as conflict,
      (select to_json(passage) from passage) as passage
    from open_quest
  `);
  return savedPassage(rows[0]);
}

// What a change saves in the list. An essay keeps its goal when settings
// doesn't give one, and null clears it. A list keeps its pin in its quest, and
// arrives in another as a new list does.
function changedColumns(
  { questId, destination }: PassageSave,
  { name, type, wordGoal }: NamedPassageSettings,
): SQL {
  if (type === "essay" && wordGoal === undefined) {
    return sql`name = ${name}`;
  }
  if (type === "essay") {
    return sql`name = ${name}, essay_word_goal = ${wordGoal}::integer`;
  }
  if (destination === questId) {
    return sql`name = ${name}, type = ${type}`;
  }
  return sql`
    name = ${name},
    type = ${type},
    quest_id = (select id from destination),
    (position, pinned_position) = ${arrival(sql`destination`)},
    pinned_row = null
  `;
}

// Changes a passage. Only one that contains tasks can change kind or quest,
// and then its items change with it: they are in relocating while it does.
async function changePassage(
  tx: Transaction,
  save: PassageSave,
  listId: PassageId,
  settings: NamedPassageSettings,
): Promise<SavedPassage> {
  const { user, questId, destination } = save;
  const { name, type } = settings;
  const isChangingGrimoire = destination !== questId;
  const move = { source: questId, destination };
  let kinds = sql`('task', 'tally')`;
  if (type === "essay") {
    kinds = sql`('essay')`;
  }
  const relocating = sql`(
    select id from lists
    where id = ${listId} and type in ${kinds}
      and (${isChangingGrimoire}::boolean or type <> ${type})
  )`;
  return await lockAndRelocate(
    () =>
      lockRelocation(
        tx,
        user,
        { ...move, items: sql`list_id = ${relocating}` },
        // A passage moves only to an Active quest.
        { needsActive: isChangingGrimoire },
      ),
    async (locked) => {
      const { rows } = await tx.execute<{
        conflict: NameConflict | null;
        passage: unknown;
        isUnlocked: boolean;
      }>(sql`
        with open_quest as (${openGrimoire(user, questId)}),
        destination as (${destinationGrimoire(user, move)}),
        conflict as ${nameConflict(tx, destination, name, listId)},
        current as (
          select id, type in ${kinds} as is_allowed from lists
          where id = ${listId} and quest_id = (select id from open_quest)
            and exists (select from destination)
        ),
        relocating as ${relocating},
        unlocked as (
          select id from list_items
          where list_id = (select id from relocating)
            and not ${isLocked(locked)}
        ),
        ready as (
          select id from current
          where is_allowed
            and not exists (select from conflict)
            and not exists (select from unlocked)
        ),
        relocated as (
          select id from relocating where id = (select id from ready)
        ),
        kind as (select ${type === "task"}::boolean as is_task),
        ${movingItems(sql`
          list_id = (select id from relocated)
        `)},
        placed as (
          select id, ${listId}::uuid as list_id, position from moving
        ),
        ${relocatedItems({ isChangingGrimoire })},
        -- Undoing an earlier change would bring back items of the old kind or
        -- quest.
        ended as (
          update list_changes set inverse = null
          where list_id = (select id from relocated)
        ),
        passage as (
          update lists set ${changedColumns(save, settings)}
          where id = (select id from ready)
          returning ${SAVED_COLUMNS}
        )
        select
          (select to_json(conflict) from conflict) as conflict,
          (select to_json(passage) from passage) as passage,
          is_allowed and exists (select from unlocked) as "isUnlocked"
        from current
      `);
      const [row] = rows;
      if (row?.isUnlocked === true && row.conflict === null) {
        return "unlocked";
      }
      return savedPassage(row);
    },
  );
}

// Adds a passage to the quest, or, with a listId, changes that one and moves
// it to the destination. An essay stays in its quest and stays an essay.
// Undefined when the passage or a quest isn't open to user.
async function savePassage(
  user: UserId,
  questId: GrimoireId,
  settings: NamedPassageSettings,
  { listId, destination = questId }: PassageEdit = {},
): Promise<Passage | PassageNameConflict | undefined> {
  if (
    destination !== questId &&
    (listId === undefined || settings.type === "essay")
  ) {
    return undefined;
  }
  const save = { user, questId, destination };
  const saved = await writeTransaction("savePassage", (tx) => {
    if (listId === undefined) {
      return addPassage(tx, save, settings);
    }
    return changePassage(tx, save, listId, settings);
  });
  if (saved === "missing") {
    return undefined;
  }
  if ("id" in saved) {
    expireReads({ accounts: [user], quests: [questId, destination] });
  }
  return saved;
}

export { savePassage };
