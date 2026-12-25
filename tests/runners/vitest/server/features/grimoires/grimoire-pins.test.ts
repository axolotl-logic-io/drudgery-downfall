import { describe, expect, test } from "vitest";
import { readGrimoirePins } from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import {
  changeGrimoirePinAction,
  setGrimoirePinPassagesAction,
} from "@/actions/features/grimoires/grimoire-pin-actions.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import {
  pinGrimoire,
  placeGrimoirePin,
} from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { pinRows } from "@/util/features/passages/passage-pin-layout.ts";

describe("personal grimoire pins", () => {
  test("appends pins and unpins without changing another member's pins", async () => {
    const { her, herData, other } = await twoUsers();
    const first = await herData.grimoire("Garden");
    const second = await herData.grimoire("Kitchen");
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
      kind: "saved",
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

  test("a member's pin leaves the owner's reads of the grimoire kept", async () => {
    const { her, herData, other } = await twoUsers();
    const grimoire = await herData.grimoire("Garden");
    await addMember(her, grimoire.id, other);

    await expect(
      doesWriteExpireRead(
        () => getGrimoire(her.id, grimoire.id),
        () => pinGrimoire(other.id, grimoire.id, true),
      ),
    ).resolves.toBe(false);
  });

  test("places pins at edges and can move a pin to the end", async () => {
    const { her, herData } = await twoUsers();
    const first = await herData.grimoire("Garden");
    const second = await herData.grimoire("Kitchen");
    const third = await herData.grimoire("Observatory");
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
    await expect(
      placeGrimoirePin(her.id, { grimoireId: first.id }),
    ).resolves.toBe("saved");
    expect(pinRows(await read())).toStrictEqual([
      [second.id],
      [third.id, first.id],
    ]);
  });

  test("saves a passage selection, skips passages that move away, and resets it", async () => {
    const { her, herData } = await twoUsers();
    const source = await herData.grimoire("Garden");
    const destination = await herData.grimoire("Kitchen");
    const { tasks, ideas } = await startingPassages(her.id, source.id);
    const foreign = await startingPassages(her.id, destination.id);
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
      setGrimoirePinPassagesAction(source.id, [foreign.tasks.id]),
    ).resolves.toStrictEqual({ kind: "problem" });
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownPassageIds: [ideas.id, tasks.id] },
    ]);
    await expect(
      doesWriteExpireRead(read, () =>
        savePassage(
          her.id,
          source.id,
          { name: "Garden ideas", type: "task" },
          { passageId: ideas.id, destination: destination.id },
        ),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownPassageIds: [tasks.id] },
    ]);
    await expect(
      setGrimoirePinPassagesAction(source.id, []),
    ).resolves.toStrictEqual({ kind: "saved" });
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
    const grimoire = await otherData.grimoire();
    await addMember(other, grimoire.id, her);
    await pinGrimoire(her.id, grimoire.id, true);
    function read(): ReturnType<typeof readGrimoirePins> {
      return readGrimoirePins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () =>
        changeGrimoireStatus(other.id, grimoire.id, "deleted"),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([]);
    await expect(
      changeGrimoirePinAction({ kind: "pin", id: grimoire.id, pinned: false }),
    ).resolves.toStrictEqual({
      kind: "problem",
    });
    await expect(
      doesWriteExpireRead(read, () =>
        changeGrimoireStatus(other.id, grimoire.id, "active"),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: grimoire.id, row: null, shownPassageIds: null },
    ]);

    await expect(
      doesWriteExpireRead(read, () =>
        removeFromGrimoire(other.id, {
          grimoireId: grimoire.id,
          person: her.id,
        }),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([]);
    await expect(
      changeGrimoirePinAction({ kind: "pin", id: grimoire.id, pinned: true }),
    ).resolves.toStrictEqual({
      kind: "problem",
    });
    await expect(
      changeGrimoirePinAction({ kind: "move", id: grimoire.id }),
    ).resolves.toStrictEqual({
      kind: "problem",
    });
    await expect(
      setGrimoirePinPassagesAction(grimoire.id, null),
    ).resolves.toStrictEqual({ kind: "problem" });

    await addMember(other, grimoire.id, her);

    await expect(read()).resolves.toStrictEqual([
      { id: grimoire.id, row: null, shownPassageIds: null },
    ]);
  });

  test("refuses more than 200 passage choices without altering the saved pin", async () => {
    const { her, herData } = await twoUsers();
    const grimoire = await herData.grimoire("Garden");
    const { tasks, ideas } = await startingPassages(her.id, grimoire.id);
    await pinGrimoire(her.id, grimoire.id, true);

    await expect(
      setGrimoirePinPassagesAction(
        grimoire.id,
        Array.from({ length: 200 }, () => tasks.id),
      ),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      setGrimoirePinPassagesAction(
        grimoire.id,
        Array.from({ length: 201 }, () => ideas.id),
      ),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: GRIMOIRES_PAGE_COPY.failed,
    });
    await expect(readGrimoirePins(her.id)).resolves.toStrictEqual([
      { id: grimoire.id, row: null, shownPassageIds: [tasks.id] },
    ]);
  });

  test("actions treat unknown ids as missing", async () => {
    const { herData } = await twoUsers();
    const grimoire = await herData.grimoire();
    const unknown = crypto.randomUUID();

    await expect(
      changeGrimoirePinAction({ kind: "pin", id: unknown, pinned: true }),
    ).resolves.toStrictEqual({
      kind: "problem",
    });
    await expect(
      changeGrimoirePinAction({ kind: "pin", id: grimoire.id, pinned: true }),
    ).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(
      changeGrimoirePinAction({
        kind: "move",
        id: grimoire.id,
        target: unknown,
        edge: "right",
      }),
    ).resolves.toStrictEqual({ kind: "problem" });
  });

  test("pinning a grimoire that is gone refreshes the user's pins", async () => {
    const { her, herData } = await twoUsers();
    await herData.grimoire();

    await expect(
      doesWriteExpireRead(
        () => readGrimoirePins(her.id),
        () =>
          changeGrimoirePinAction({
            kind: "pin",
            id: crypto.randomUUID(),
            pinned: true,
          }),
      ),
    ).resolves.toBe(true);
  });

  test("pinning a grimoire that is already pinned refreshes the user's pins", async () => {
    const { her, herData } = await twoUsers();
    const grimoire = await herData.grimoire();
    const pin = { kind: "pin", id: grimoire.id, pinned: true };
    await expect(changeGrimoirePinAction(pin)).resolves.toStrictEqual({
      kind: "saved",
    });

    await expect(
      doesWriteExpireRead(
        () => readGrimoirePins(her.id),
        () => changeGrimoirePinAction(pin),
      ),
    ).resolves.toBe(true);
  });
});
