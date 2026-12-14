import { describe, expect, test } from "vitest";
import {
  pinLibraryQuestAction,
  placeLibraryPinAction,
  setLibraryPinListsAction,
} from "@/actions/library/library-pin-actions.ts";
import { readLibraryPins } from "@/library/library-pin-reads.ts";
import {
  pinLibraryQuest,
  placeLibraryPin,
} from "@/library/library-pin-writes.ts";
import { pinRows } from "@/lists/list-pin-layout.ts";
import { readLists, saveList } from "@/lists/list-store.ts";
import { removeFromQuest } from "@/quests/membership-store.ts";
import { changeQuestStatus } from "@/quests/store.ts";
import { addMember } from "../../support/quests/quest-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { writeExpiresRead } from "../test-database/read-cache-test-kit.ts";
import { twoUsers } from "../test-database/two-users-test-kit.ts";

describe("personal grimoire pins", () => {
  test("appends pins and unpins without changing another member's pins", async () => {
    const { her, herData, other } = await twoUsers();
    const first = await herData.quest("Garden");
    const second = await herData.quest("Kitchen");
    await addMember(her, first.id, other);
    await pinLibraryQuest(other.id, first.id, true);
    function read(): ReturnType<typeof readLibraryPins> {
      return readLibraryPins(her.id);
    }

    await expect(
      writeExpiresRead(read, () => pinLibraryQuestAction(first.id, true)),
    ).resolves.toBe(true);
    await expect(pinLibraryQuestAction(second.id, true)).resolves.toStrictEqual(
      { ok: true },
    );
    await expect(pinLibraryQuest(her.id, first.id, true)).resolves.toBe(
      "unchanged",
    );
    expect((await read()).map(({ id }) => id)).toStrictEqual([
      first.id,
      second.id,
    ]);
    await expect(
      writeExpiresRead(read, () => pinLibraryQuestAction(first.id, false)),
    ).resolves.toBe(true);
    expect((await read()).map(({ id }) => id)).toStrictEqual([second.id]);
    expect((await readLibraryPins(other.id)).map(({ id }) => id)).toStrictEqual(
      [first.id],
    );
  });

  test("places pins at edges and can move a pin to the end", async () => {
    const { her, herData } = await twoUsers();
    const first = await herData.quest("Garden");
    const second = await herData.quest("Kitchen");
    const third = await herData.quest("Observatory");
    await pinLibraryQuest(her.id, first.id, true);
    await pinLibraryQuest(her.id, second.id, true);
    await pinLibraryQuest(her.id, third.id, true);
    function read(): ReturnType<typeof readLibraryPins> {
      return readLibraryPins(her.id);
    }

    await expect(
      writeExpiresRead(read, () =>
        placeLibraryPinAction(third.id, second.id, "right"),
      ),
    ).resolves.toBe(true);
    expect(pinRows(await read())).toStrictEqual([
      [first.id],
      [second.id, third.id],
    ]);
    await expect(placeLibraryPin(her.id, { questId: first.id })).resolves.toBe(
      "saved",
    );
    expect(pinRows(await read())).toStrictEqual([
      [second.id],
      [third.id, first.id],
    ]);
  });

  test("saves a passage selection, skips passages that move away, and resets it", async () => {
    const { her, herData } = await twoUsers();
    const source = await herData.quest("Garden");
    const destination = await herData.quest("Kitchen");
    const [tasks, ideas] = await readLists(her.id, source.id);
    const [foreign] = await readLists(her.id, destination.id);
    requireTestCondition(
      tasks !== undefined && ideas !== undefined && foreign !== undefined,
      "Both grimoires have passages",
    );
    await pinLibraryQuest(her.id, source.id, true);
    function read(): ReturnType<typeof readLibraryPins> {
      return readLibraryPins(her.id);
    }

    await expect(
      writeExpiresRead(read, () =>
        setLibraryPinListsAction(source.id, [ideas.id, tasks.id]),
      ),
    ).resolves.toBe(true);
    await expect(
      setLibraryPinListsAction(source.id, [foreign.id]),
    ).resolves.toStrictEqual({ ok: false });
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownListIds: [ideas.id, tasks.id] },
    ]);
    await expect(
      writeExpiresRead(read, () =>
        saveList(
          her.id,
          source.id,
          { name: "Garden ideas", type: "plain" },
          { listId: ideas.id, destination: destination.id },
        ),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownListIds: [tasks.id] },
    ]);
    await expect(
      setLibraryPinListsAction(source.id, []),
    ).resolves.toStrictEqual({ ok: true });
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownListIds: [] },
    ]);
    await expect(
      writeExpiresRead(read, () => setLibraryPinListsAction(source.id, null)),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownListIds: null },
    ]);
  });

  test("hides Deleted and closed grimoires and keeps their pins for restored access", async () => {
    const { her, other, otherData } = await twoUsers();
    const quest = await otherData.quest();
    await addMember(other, quest.id, her);
    await pinLibraryQuest(her.id, quest.id, true);
    function read(): ReturnType<typeof readLibraryPins> {
      return readLibraryPins(her.id);
    }

    await expect(
      writeExpiresRead(read, () =>
        changeQuestStatus(other.id, quest.id, "deleted"),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([]);
    await expect(pinLibraryQuestAction(quest.id, false)).resolves.toStrictEqual(
      { ok: false },
    );
    await expect(
      writeExpiresRead(read, () =>
        changeQuestStatus(other.id, quest.id, "active"),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: quest.id, row: null, shownListIds: null },
    ]);

    await expect(
      writeExpiresRead(read, () =>
        removeFromQuest(other.id, { questId: quest.id, person: her.id }),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([]);
    await expect(pinLibraryQuestAction(quest.id, true)).resolves.toStrictEqual({
      ok: false,
    });
    await expect(placeLibraryPinAction(quest.id)).resolves.toStrictEqual({
      ok: false,
    });
    await expect(
      setLibraryPinListsAction(quest.id, null),
    ).resolves.toStrictEqual({ ok: false });

    await addMember(other, quest.id, her);

    await expect(read()).resolves.toStrictEqual([
      { id: quest.id, row: null, shownListIds: null },
    ]);
  });

  test("actions treat malformed and unknown ids as missing", async () => {
    const { herData } = await twoUsers();
    const quest = await herData.quest();
    const unknown = crypto.randomUUID();

    await expect(pinLibraryQuestAction("bad-id", true)).resolves.toStrictEqual({
      ok: false,
    });
    await expect(pinLibraryQuestAction(unknown, true)).resolves.toStrictEqual({
      ok: false,
    });
    await expect(pinLibraryQuestAction(quest.id, true)).resolves.toStrictEqual({
      ok: true,
    });
    await expect(
      placeLibraryPinAction(quest.id, unknown, "right"),
    ).resolves.toStrictEqual({ ok: false });
    await expect(
      placeLibraryPinAction(quest.id, undefined, "right"),
    ).resolves.toStrictEqual({ ok: false });
    await expect(
      setLibraryPinListsAction(quest.id, ["bad-id"]),
    ).resolves.toStrictEqual({ ok: false });
  });
});
