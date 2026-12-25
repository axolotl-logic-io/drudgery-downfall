// Adds a passage to a grimoire, and changes one's settings: its name, its kind,
// its word goal and the grimoire it is in. Each locks first, and then one
// statement checks and saves everything.
import { type SQL, sql } from "drizzle-orm";
import {
  LIST_PASSAGE_KIND,
  type NamedPassageSettings,
  type Passage,
  type PassageId,
  type PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { openGrimoire } from "@/server/features/experience/check-off-parts.ts";
import {
  destinationGrimoire,
  lockRelocation,
  movingTasks,
  relocatedTasks,
} from "@/server/features/passages/passage-moves.ts";
import {
  type NameConflict,
  nameConflict,
} from "@/server/features/passages/passage-names.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import {
  orNull,
  type Row,
  readObject,
  readStatement,
} from "@/server/shared/db/read-rows.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

interface PassageEdit {
  readonly passageId?: PassageId | undefined;
  readonly destination?: GrimoireId | undefined;
}

// Who saves a passage, the grimoire it is in, and the grimoire it goes to,
// which is the same one unless it moves.
interface PassageSave {
  readonly user: UserId;
  readonly grimoireId: GrimoireId;
  readonly destination: GrimoireId;
}

type SavedPassage =
  | { readonly kind: "saved"; readonly passage: Passage }
  | PassageNameConflict
  | { readonly kind: "missing" | "inactive" | "invalid" };

// The saved passage, for the part named passage to return as saved.
const SAVED_PASSAGE: SQL<Passage> = readObject(PASSAGE_FIELDS);

// What a statement that saves a passage answers: a name that is taken, or the
// passage it saved. No row when a grimoire or the passage isn't open to the
// user.
const SAVED_FIELDS = {
  conflict: sql<NameConflict | null>`(select to_json(conflict) from conflict)`,
  passage: orNull(
    sql`(select saved from passage)`.mapWith(SAVED_PASSAGE.decoder),
  ),
} as const;

function savedPassage(row: Row<typeof SAVED_FIELDS> | undefined): SavedPassage {
  if (row === undefined) {
    return { kind: "missing" };
  }
  if (row.conflict !== null) {
    return { kind: "name-taken", ...row.conflict };
  }
  if (row.passage === null) {
    return { kind: "missing" };
  }
  return { kind: "saved", passage: row.passage };
}

// Where a passage goes in the grimoire it arrives in: last, and pinned when it
// is the grimoire's first. The grimoire's row is in the part named grimoire.
function arrival(grimoire: SQL): SQL {
  return sql`(
    select
      coalesce(max(position) + 1, 0) as position,
      case when max(position) is null then 0 end as pinned_position
    from passages where grimoire_id = (select id from ${grimoire})
  )`;
}

async function addPassage(
  tx: Transaction,
  { user, grimoireId }: PassageSave,
  { name, type, wordGoal }: NamedPassageSettings,
): Promise<SavedPassage> {
  if ((await lockGrimoires(tx, user, [grimoireId])) === "missing") {
    return { kind: "missing" };
  }
  const isEssay = type === "essay";
  const essayWordGoal: number | null = isEssay ? (wordGoal ?? null) : null;
  const [row] = await readStatement(
    tx,
    SAVED_FIELDS,
    (columns) => sql`
    with open_grimoire as (${openGrimoire(user, grimoireId)}),
    conflict as ${nameConflict(tx, grimoireId, name)},
    passage as (
      insert into passages (
        grimoire_id, name, type, essay_word_goal, position, pinned_position
      )
      select
        open_grimoire.id, ${name}, ${type}, ${essayWordGoal}::integer,
        place.position, place.pinned_position
      from open_grimoire cross join ${arrival(sql`open_grimoire`)} as place
      where not exists (select from conflict)
      returning id, grimoire_id, ${SAVED_PASSAGE} as saved
    ),
    adding as (
      insert into events (user_id, event, grimoire_id, source)
      select ${user}::uuid, 'adding', grimoire_id, id::text
      from passage where ${isEssay}::boolean
    )
    select ${columns} from open_grimoire
  `,
  );
  return savedPassage(row);
}

// What a change saves in the passage. An essay keeps its goal when settings
// doesn't give one, and null clears it. A passage keeps its pin in its
// grimoire, and arrives in another as a new passage does.
function changedColumns(
  { grimoireId, destination }: PassageSave,
  { name, type, wordGoal }: NamedPassageSettings,
): SQL {
  if (type === "essay" && wordGoal === undefined) {
    return sql`name = ${name}`;
  }
  if (type === "essay") {
    return sql`name = ${name}, essay_word_goal = ${wordGoal}::integer`;
  }
  if (destination === grimoireId) {
    return sql`name = ${name}, type = ${type}`;
  }
  return sql`
    name = ${name},
    type = ${type},
    grimoire_id = (select id from destination),
    (position, pinned_position) = ${arrival(sql`destination`)},
    pinned_row = null
  `;
}

// Changes a passage. Only one that contains tasks can change kind or grimoire,
// and then its tasks change with it.
async function changePassage(
  tx: Transaction,
  save: PassageSave,
  passageId: PassageId,
  settings: NamedPassageSettings,
): Promise<SavedPassage> {
  const { user, grimoireId, destination } = save;
  const { name, type } = settings;
  const isChangingGrimoire = destination !== grimoireId;
  const move = { source: grimoireId, destination };
  const kinds = type === "essay" ? ["essay"] : LIST_PASSAGE_KIND.options;
  const relocating = sql`(
    select id from passages
    where id = ${passageId} and type in ${kinds}
      and (${isChangingGrimoire}::boolean or type <> ${type})
  )`;
  const locked = await lockRelocation(
    tx,
    user,
    { ...move, tasks: sql`passage_id = ${relocating}` },
    // A passage moves only to an Active grimoire.
    { needsActive: isChangingGrimoire },
  );
  if (locked !== "locked") {
    return { kind: locked };
  }
  const [row] = await readStatement(
    tx,
    SAVED_FIELDS,
    (columns) => sql`
    with open_grimoire as (${openGrimoire(user, grimoireId)}),
    destination as (${destinationGrimoire(user, move)}),
    conflict as ${nameConflict(tx, destination, name, passageId)},
    current as (
      select id, type in ${kinds} as is_allowed from passages
      where id = ${passageId} and grimoire_id = (select id from open_grimoire)
        and exists (select from destination)
    ),
    ready as (
      select id from current
      where is_allowed and not exists (select from conflict)
    ),
    relocated as (
      select id from ${relocating} as relocating
      where id = (select id from ready)
    ),
    ${movingTasks(sql`
      passage_id = (select id from relocated)
    `)},
    ${relocatedTasks({
      isChangingGrimoire,
      kind: sql`select ${type === "task"}::boolean as is_task`,
      placed: sql`
        select id, ${passageId}::uuid as passage_id, position from moving
      `,
    })},
    -- Undoing an earlier change would bring back tasks of the old kind or
    -- grimoire.
    ended as (
      update passage_changes set inverse = null
      where passage_id = (select id from relocated)
    ),
    passage as (
      update passages set ${changedColumns(save, settings)}
      where id = (select id from ready)
      returning ${SAVED_PASSAGE} as saved
    )
    select ${columns} from current
  `,
  );
  return savedPassage(row);
}

// Adds a passage to the grimoire, or, with a passageId, changes that one and
// moves it to the destination. An essay stays in its grimoire and stays an
// essay. "missing" when the passage or a grimoire isn't open to user, "inactive"
// when the passage would move to a grimoire that isn't Active, and "invalid" when
// it can't move. Its reads stay as they were then, because the page's update
// could close the form that holds what was typed.
async function savePassage(
  user: UserId,
  grimoireId: GrimoireId,
  settings: NamedPassageSettings,
  { passageId, destination = grimoireId }: PassageEdit = {},
): Promise<SavedPassage> {
  if (
    destination !== grimoireId &&
    (passageId === undefined || settings.type === "essay")
  ) {
    return { kind: "invalid" };
  }
  const save = { user, grimoireId, destination };
  const saved = await writeTransaction("savePassage", (tx) => {
    if (passageId === undefined) {
      return addPassage(tx, save, settings);
    }
    return changePassage(tx, save, passageId, settings);
  });
  if (saved.kind === "saved") {
    expireReads({ accounts: [user], grimoires: [grimoireId, destination] });
  }
  return saved;
}

export { savePassage };
