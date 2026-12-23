// How many statements each change to a passage sends: one for the locks and
// one for the rest, however much the passage holds.
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type {
  NamedPassageSettings,
  PassageId,
} from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  readPassages,
  readTasksNow,
} from "../../support/test-database/page-reads-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

type Change = Parameters<typeof writePassageContents>[3];

const SENT = 2;
const FEW = 2;
const MANY = 12;

function cadenceOf(count: number): Cadence | undefined {
  if (count % 2 === 0) {
    return "daily";
  }
  return undefined;
}

interface FilledPassage {
  readonly owner: User;
  readonly quest: Grimoire;
  readonly listId: PassageId;
  readonly first: Task;
  readonly last: Task;
}

// A quest whose Tasks has size tasks, half of them repeating, and all of them
// checked off.
async function filled(size: number, owner: User): Promise<FilledPassage> {
  const data = testData(owner);
  const quest = await data.quest();
  const [list] = await readPassages(owner.id, quest.id);
  requireTestCondition(list !== undefined, "Missing list");
  const listId = list.id;
  await Promise.all(
    Array.from({ length: size }, async (_, count) => {
      const { id } = await data.task(quest, `Task ${count}`, cadenceOf(count));
      await writePassageContents(owner.id, quest.id, listId, {
        kind: "check",
        id,
        checkedOff: true,
      });
    }),
  );
  const items = await readTasksNow(owner.id, quest.id, listId);
  const [first, last] = [items[0], items.at(-1)];
  requireTestCondition(
    first !== undefined && last !== undefined,
    "Missing tasks",
  );
  return { owner, quest, listId, first, last };
}

// Saves the change, and answers the version saved and the statements sent.
async function sentBy(
  { owner, quest, listId }: FilledPassage,
  change: Change,
): Promise<{ readonly version: number; readonly sent: number }> {
  let version = 0;
  const statements = await statementsOf(async () => {
    const written = await writePassageContents(
      owner.id,
      quest.id,
      listId,
      change,
    );
    requireTestCondition(
      written.result === "saved",
      `The ${change.kind} answered ${written.result}`,
    );
    ({ version } = written);
  });
  return { version, sent: statements.length };
}

type ChangedPassage = Pick<FilledPassage, "first" | "last">;

const UNDONE_CHANGES: Readonly<
  Record<string, (passage: ChangedPassage) => Change>
> = {
  "an add": (): Change => ({ kind: "add", text: "Run" }),
  "an add of a repeating task": (): Change => ({
    kind: "add",
    text: "Run",
    cadence: "daily",
  }),
  "a new text": ({ first: { id } }: ChangedPassage): Change => ({
    kind: "edit",
    id,
    text: "Run",
  }),
  "a new text and cadence": ({ first: { id } }: ChangedPassage): Change => ({
    kind: "edit",
    id,
    text: "Run",
    cadence: "weekly",
  }),
  "a split": ({ first: { id } }: ChangedPassage): Change => ({
    kind: "split",
    id,
    texts: ["Run", "Swim", "Row"],
  }),
  "a removal": ({ first: { id } }: ChangedPassage): Change => ({
    kind: "remove",
    id,
  }),
  "an uncheck": ({ last: { id } }: ChangedPassage): Change => ({
    kind: "check",
    id,
    checkedOff: false,
  }),
};

describe.each([FEW, MANY])(
  "a passage of %i tasks sends two statements",
  (size) => {
    test.each(Object.entries(UNDONE_CHANGES))(
      "for %s, its Undo and its Redo",
      async (_, of) => {
        const passage = await filled(size, await testUser());

        const saved = await sentBy(passage, of(passage));
        const undone = await sentBy(passage, {
          kind: "undo",
          version: saved.version,
        });
        const redone = await sentBy(passage, {
          kind: "redo",
          version: undone.version,
        });

        expect([saved.sent, undone.sent, redone.sent]).toStrictEqual([
          SENT,
          SENT,
          SENT,
        ]);
      },
    );

    test("for a new order", async () => {
      const passage = await filled(size, await testUser());
      const { first, last } = passage;

      await expect(
        sentBy(passage, { kind: "place", id: last.id, before: first.id }),
      ).resolves.toMatchObject({ sent: SENT });
    });

    test("for a task that moves to another quest", async () => {
      const passage = await filled(size, await testUser());
      const other = await filled(size, passage.owner);

      await expect(
        sentBy(passage, {
          kind: "move",
          id: passage.first.id,
          destination: other.listId,
          destinationGrimoire: other.quest.id,
        }),
      ).resolves.toMatchObject({ sent: SENT });
    });

    test.each<{
      readonly write: string;
      readonly settings: NamedPassageSettings;
      readonly edit: (
        passage: FilledPassage,
        other: FilledPassage,
      ) => Parameters<typeof savePassage>[3];
    }>([
      {
        write: "a new passage",
        settings: { name: "Runs", type: "task" },
        edit: () => ({}),
      },
      {
        write: "a new essay",
        settings: { name: "Runs", type: "essay" },
        edit: () => ({}),
      },
      {
        write: "a new name",
        settings: { name: "Runs", type: "task" },
        edit: ({ listId }: FilledPassage) => ({ listId }),
      },
      {
        write: "another kind",
        settings: { name: "Runs", type: "tally" },
        edit: ({ listId }: FilledPassage) => ({ listId }),
      },
      {
        write: "a move",
        settings: { name: "Runs", type: "task" },
        edit: ({ listId }: FilledPassage, { quest }: FilledPassage) => ({
          listId,
          destination: quest.id,
        }),
      },
      {
        write: "a move as another kind",
        settings: { name: "Runs", type: "tally" },
        edit: ({ listId }: FilledPassage, { quest }: FilledPassage) => ({
          listId,
          destination: quest.id,
        }),
      },
    ])("for $write", async ({ settings, edit }) => {
      const passage = await filled(size, await testUser());
      const { owner, quest } = passage;
      const other = await filled(size, owner);

      const statements = await statementsOf(async () => {
        await expect(
          savePassage(owner.id, quest.id, settings, edit(passage, other)),
        ).resolves.toMatchObject(settings);
      });

      expect(statements).toHaveLength(SENT);
    });
  },
);

test("an essay's new name and cleared word goal take two statements", async () => {
  const owner = await testUser();
  const { id: questId } = await testData(owner).quest();
  const essay = await savePassage(owner.id, questId, {
    name: "Draft",
    type: "essay",
    wordGoal: 500,
  });
  requireTestCondition(
    essay !== undefined && "id" in essay,
    "The essay was not saved",
  );

  const statements = await statementsOf(async () => {
    await expect(
      savePassage(
        owner.id,
        questId,
        { name: "Final", type: "essay", wordGoal: null },
        { listId: essay.id },
      ),
    ).resolves.toMatchObject({ name: "Final" });
  });

  expect(statements).toHaveLength(SENT);
});
