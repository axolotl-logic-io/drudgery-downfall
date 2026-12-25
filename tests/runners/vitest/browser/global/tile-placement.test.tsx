import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { click } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  type Reorder,
  ReorderContext,
} from "@/components/base/reorder-context.ts";
import { TilePlacement } from "@/components/base/tile-placement.tsx";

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
      .getByRole(...named("combobox", t("reorder.relativeTo")))
      .selectOptions("reading");
    await click(
      page.getByRole(
        ...named("button", t("reorder.place.left", { text: "Reading" })),
      ),
    );

    expect(placeTile).toHaveBeenCalledExactlyOnceWith("reading", "left");
  });
});
