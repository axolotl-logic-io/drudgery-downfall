import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type pg from "pg";
import { quests } from "../../src/server/infrastructure/db/tables/grimoires.ts";
import {
  passages,
  spells,
} from "../../src/server/infrastructure/db/tables/passages.ts";
import { users } from "../../src/server/infrastructure/db/tables/users.ts";
import type { SpellPassageKind } from "../../src/shared/domain/passages/passage.ts";
import type { Cadence } from "../../src/shared/domain/streaks/streaks.ts";

// This stable ID lets concurrent sign-in commands agree on one example and
// keeps later sign-ins from changing it, even after it has been renamed.
const EXAMPLE_GRIMOIRE_ID = "7bc0165b-a767-45c3-a1bd-58d1a7823423";

interface ExampleSpell {
  readonly text: string;
  readonly cadence?: Cadence;
  readonly daysFromToday?: number;
}

interface ExamplePassage {
  readonly type: SpellPassageKind;
  readonly name: string;
  readonly pinned?: boolean;
  readonly spells: readonly ExampleSpell[];
}

const EXAMPLE_SCROLLS: readonly ExamplePassage[] = [
  {
    type: "task",
    name: "Garden tasks",
    pinned: true,
    spells: [
      { text: "Measure the balcony for planters" },
      { text: "Pick up potting soil" },
      { text: "Check whether the seedlings need water", cadence: "daily" },
      { text: "Rotate the pots toward the light", cadence: "weekly" },
      { text: "Review the planting plan", cadence: "monthly" },
    ],
  },
  {
    type: "plain",
    name: "Plant ideas",
    spells: [
      { text: "Basil for the sunny corner" },
      { text: "Mint in a pot of its own" },
    ],
  },
  {
    type: "quick-note",
    name: "Garden journal",
    spells: [
      {
        text: "The balcony gets direct sun until early afternoon.\nThe corner by the door stays cooler.",
      },
    ],
  },
  {
    type: "tally",
    name: "Seedlings planted",
    spells: [{ text: "Herbs" }, { text: "Flowers" }],
  },
  {
    type: "date",
    name: "Garden dates",
    pinned: true,
    spells: [
      { text: "Plan the first round of planting", daysFromToday: -3 },
      { text: "Start seeds indoors", daysFromToday: 0 },
      { text: "Visit the seed swap", daysFromToday: 7 },
    ],
  },
];

// Adds the example once, in the same transaction as the developer sign-in link.
async function seedExampleGrimoire(
  client: pg.Client,
  userId: string,
): Promise<void> {
  const db = drizzle({ client });
  const [quest] = await db
    .insert(quests)
    .values({
      id: EXAMPLE_GRIMOIRE_ID,
      userId,
      name: "Example · Plan a balcony garden",
    })
    .onConflictDoNothing({ target: quests.id })
    .returning({ id: quests.id });
  if (quest === undefined) {
    return;
  }

  const scrolls = await db
    .insert(passages)
    .values(
      EXAMPLE_SCROLLS.map(({ name, type, pinned }, position) => {
        let pinnedPosition: number | null = null;
        if (pinned === true) {
          pinnedPosition = position;
        }
        return { questId: quest.id, name, type, position, pinnedPosition };
      }),
    )
    .returning({ id: passages.id, position: passages.position });
  const passageIds = new Map(scrolls.map(({ id, position }) => [position, id]));
  const today = sql`(
    now() AT TIME ZONE (SELECT ${users.timeZone} FROM ${users} WHERE ${users.id} = ${userId})
  )::date`;

  let nextTaskNumber = 1;
  const items = EXAMPLE_SCROLLS.flatMap(
    ({ type, spells: entries }, passagePosition) => {
      const listId = passageIds.get(passagePosition);
      if (listId === undefined) {
        throw new Error("The example scroll was not saved.");
      }
      return entries.map(({ text, cadence, daysFromToday }, position) => {
        let taskNumber: number | undefined;
        if (type === "task") {
          taskNumber = nextTaskNumber;
          nextTaskNumber += 1;
        }
        let day: typeof today | undefined;
        if (daysFromToday !== undefined) {
          day = sql`${today} + ${daysFromToday}::int`;
        }
        let recurringSince: typeof today | undefined;
        if (cadence !== undefined) {
          recurringSince = sql`now()`;
        }
        return {
          questId: quest.id,
          listId,
          position,
          text,
          taskNumber,
          day,
          cadence,
          recurring: cadence !== undefined,
          recurringSince,
        };
      });
    },
  );
  await db.insert(spells).values(items);
  await db
    .update(quests)
    .set({ nextTaskNumber })
    .where(eq(quests.id, quest.id));
}

export { seedExampleGrimoire };
