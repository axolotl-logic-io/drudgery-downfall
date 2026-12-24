import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  type Reorder,
  ReorderContext,
} from "@/components/base/reorder-context.ts";
import { TilePlacement } from "@/components/base/tile-placement.tsx";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import { named } from "../../../../shared/stable/named.ts";
import { click } from "../shared/stable/browser.ts";

function unexpectedMove(): never {
  throw new Error("Unexpected move");
}

const TILE_ID = "tasks";

const SELECTED: Reorder = {
  drag: undefined,
  selected: TILE_ID,
  tiles: [
    { id: TILE_ID, label: "Tasks" },
    { id: "tallies", label: "Exercise" },
    { id: "reading", label: "Reading" },
  ],
  select: undefined,
  placeTile: unexpectedMove,
  closePlacement: unexpectedMove,
  start: unexpectedMove,
  move: unexpectedMove,
  drop: unexpectedMove,
  cancel: unexpectedMove,
  keyboard: unexpectedMove,
};

describe("a selected tile's placement controls", () => {
  test("place the tile beside the tile chosen", async () => {
    const placeTile = vi.fn<Reorder["placeTile"]>();
    await render(
      <ReorderContext value={{ ...SELECTED, placeTile }}>
        <TilePlacement id={TILE_ID} />
      </ReorderContext>,
    );
    await page
      .getByRole(...named("combobox", REORDER_COPY.relativeTo))
      .selectOptions("reading");
    await click(
      page.getByRole(...named("button", REORDER_COPY.place("left", "Reading"))),
    );

    expect(placeTile).toHaveBeenCalledExactlyOnceWith("reading", "left");
  });
});
