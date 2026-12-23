import { describe, expect, test } from "vitest";
import {
  changeGrimoirePinAction,
  setGrimoirePinPassagesAction,
} from "@/actions/features/grimoires/grimoire-pin-actions.ts";
import {
  pinGrimoire,
  placeGrimoirePin,
} from "@/server/db/features/grimoires/grimoire-pin-writes.ts";
import { changeGrimoireStatus } from "@/server/db/features/grimoires/grimoire-writes.ts";
import { removeFromGrimoire } from "@/server/db/features/grimoires/membership-writes.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { pinRows } from "@/shared/rules/passages/passage-pin-layout.ts";
import { readGrimoirePins } from "../../support/grimoires/grimoire-list-test-kit.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { twoUsers } from "../test-database/two-users-test-kit.ts";

describe("personal grimoire pins", () => {
  test("appends pins and unpins without changing another member's pins", async () => {
    const { her, herData, other } = await twoUsers();
    const first = await herData.quest("Garden");
    const second = await herData.quest("Kitchen");
    await addMember(her, first.id, other);
    await pinGrimoire(other.id, first.id, true);
    function read(): ReturnType<typeof readGrimoirePins> {
      return readGrimoirePins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () =>
        changeGrimoirePinAction({ kind: "pin", id: first.id, pinned: true }),
      ),
    ).resolves.toBe(true);
    await expect(
      changeGrimoirePinAction({ kind: "pin", id: second.id, pinned: true }),
    ).resolves.toStrictEqual({
      ok: true,
    });
    await expect(pinGrimoire(her.id, first.id, true)).resolves.toBe(
      "unchanged",
    );
    expect((await read()).map(({ id }) => id)).toStrictEqual([
      first.id,
      second.id,
    ]);
    await expect(
      doesWriteExpireRead(read, () =>
        changeGrimoirePinAction({ kind: "pin", id: first.id, pinned: false }),
      ),
    ).resolves.toBe(true);
    expect((await read()).map(({ id }) => id)).toStrictEqual([second.id]);
    expect(
      (await readGrimoirePins(other.id)).map(({ id }) => id),
    ).toStrictEqual([first.id]);
  });

  test("places pins at edges and can move a pin to the end", async () => {
    const { her, herData } = await twoUsers();
    const first = await herData.quest("Garden");
    const second = await herData.quest("Kitchen");
    const third = await herData.quest("Observatory");
    await pinGrimoire(her.id, first.id, true);
    await pinGrimoire(her.id, second.id, true);
    await pinGrimoire(her.id, third.id, true);
    function read(): ReturnType<typeof readGrimoirePins> {
      return readGrimoirePins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () =>
        changeGrimoirePinAction({
          kind: "move",
          id: third.id,
          target: second.id,
          edge: "right",
        }),
      ),
    ).resolves.toBe(true);
    expect(pinRows(await read())).toStrictEqual([
      [first.id],
      [second.id, third.id],
    ]);
    await expect(placeGrimoirePin(her.id, { questId: first.id })).resolves.toBe(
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
    const [tasks, ideas] = await readPassages(her.id, source.id);
    const [foreign] = await readPassages(her.id, destination.id);
    requireTestCondition(
      tasks !== undefined && ideas !== undefined && foreign !== undefined,
      "Both grimoires have passages",
    );
    await pinGrimoire(her.id, source.id, true);
    function read(): ReturnType<typeof readGrimoirePins> {
      return readGrimoirePins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () =>
        setGrimoirePinPassagesAction(source.id, [ideas.id, tasks.id]),
      ),
    ).resolves.toBe(true);
    await expect(
      setGrimoirePinPassagesAction(source.id, [foreign.id]),
    ).resolves.toStrictEqual({ ok: false });
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownPassageIds: [ideas.id, tasks.id] },
    ]);
    await expect(
      doesWriteExpireRead(read, () =>
        savePassage(
          her.id,
          source.id,
          { name: "Garden ideas", type: "task" },
          { listId: ideas.id, destination: destination.id },
        ),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownPassageIds: [tasks.id] },
    ]);
    await expect(
      setGrimoirePinPassagesAction(source.id, []),
    ).resolves.toStrictEqual({ ok: true });
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownPassageIds: [] },
    ]);
    await expect(
      doesWriteExpireRead(read, () =>
        setGrimoirePinPassagesAction(source.id, null),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownPassageIds: null },
    ]);
  });

  test("hides Deleted and closed grimoires and keeps their pins for restored access", async () => {
    const { her, other, otherData } = await twoUsers();
    const quest = await otherData.quest();
    await addMember(other, quest.id, her);
    await pinGrimoire(her.id, quest.id, true);
    function read(): ReturnType<typeof readGrimoirePins> {
      return readGrimoirePins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () =>
        changeGrimoireStatus(other.id, quest.id, "deleted"),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([]);
    await expect(
      changeGrimoirePinAction({ kind: "pin", id: quest.id, pinned: false }),
    ).resolves.toStrictEqual({
      ok: false,
    });
    await expect(
      doesWriteExpireRead(read, () =>
        changeGrimoireStatus(other.id, quest.id, "active"),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: quest.id, row: null, shownPassageIds: null },
    ]);

    await expect(
      doesWriteExpireRead(read, () =>
        removeFromGrimoire(other.id, { questId: quest.id, person: her.id }),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([]);
    await expect(
      changeGrimoirePinAction({ kind: "pin", id: quest.id, pinned: true }),
    ).resolves.toStrictEqual({
      ok: false,
    });
    await expect(
      changeGrimoirePinAction({ kind: "move", id: quest.id }),
    ).resolves.toStrictEqual({
      ok: false,
    });
    await expect(
      setGrimoirePinPassagesAction(quest.id, null),
    ).resolves.toStrictEqual({ ok: false });

    await addMember(other, quest.id, her);

    await expect(read()).resolves.toStrictEqual([
      { id: quest.id, row: null, shownPassageIds: null },
    ]);
  });

  test("refuses more than 200 passage choices without altering the saved pin", async () => {
    const { her, herData } = await twoUsers();
    const grimoire = await herData.quest("Garden");
    const [tasks, ideas] = await readPassages(her.id, grimoire.id);
    requireTestCondition(
      tasks !== undefined && ideas !== undefined,
      "Starter grimoire has passages",
    );
    await pinGrimoire(her.id, grimoire.id, true);

    await expect(
      setGrimoirePinPassagesAction(
        grimoire.id,
        Array.from({ length: 200 }, () => tasks.id),
      ),
    ).resolves.toStrictEqual({ ok: true });
    await expect(
      setGrimoirePinPassagesAction(
        grimoire.id,
        Array.from({ length: 201 }, () => ideas.id),
      ),
    ).resolves.toStrictEqual({ ok: false });
    await expect(readGrimoirePins(her.id)).resolves.toStrictEqual([
      { id: grimoire.id, row: null, shownPassageIds: [tasks.id] },
    ]);
  });

  test("actions treat malformed and unknown ids as missing", async () => {
    const { herData } = await twoUsers();
    const quest = await herData.quest();
    const unknown = crypto.randomUUID();

    await expect(
      changeGrimoirePinAction({ kind: "pin", id: "bad-id", pinned: true }),
    ).resolves.toStrictEqual({
      ok: false,
    });
    await expect(
      changeGrimoirePinAction({ kind: "pin", id: unknown, pinned: true }),
    ).resolves.toStrictEqual({
      ok: false,
    });
    await expect(
      changeGrimoirePinAction({ kind: "pin", id: quest.id, pinned: true }),
    ).resolves.toStrictEqual({
      ok: true,
    });
    await expect(
      changeGrimoirePinAction({
        kind: "move",
        id: quest.id,
        target: unknown,
        edge: "right",
      }),
    ).resolves.toStrictEqual({ ok: false });
    await expect(
      changeGrimoirePinAction({ kind: "move", id: quest.id, edge: "right" }),
    ).resolves.toStrictEqual({ ok: false });
    await expect(
      setGrimoirePinPassagesAction(quest.id, ["bad-id"]),
    ).resolves.toStrictEqual({ ok: false });
  });
});
