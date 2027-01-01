import { describe, expect, test } from "vitest";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { readSkirmishPins } from "@/server/features/pins/widget-pin-reads.ts";
import { changeWidgetPins } from "@/server/features/pins/widget-pin-writes.ts";
import { SKIRMISH_PAGE } from "@/server/features/pins/widget-pins.ts";
import { pinRows } from "@/shared/features/passages/passage-pin-layout.ts";

describe("the pins on the fight page", () => {
  test("start as the monster above the tasks, and a new pin goes below them", async () => {
    const { id } = await testUser();

    expect(pinRows(await readSkirmishPins(id))).toStrictEqual([["monster"], ["tasks"]]);

    await changeWidgetPins(id, SKIRMISH_PAGE, { kind: "pin", id: "log", pinned: true });

    expect(pinRows(await readSkirmishPins(id))).toStrictEqual([["monster"], ["tasks"], ["log"]]);
  });
});
