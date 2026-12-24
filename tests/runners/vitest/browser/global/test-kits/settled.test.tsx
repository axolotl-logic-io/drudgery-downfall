import { describe, expect, test } from "vitest";
import {
  boxOf,
  boxOfNow,
  nextRenderingUpdate,
  settled,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";

const GROWN_WIDTH_PX = 120;

function appendBox(): HTMLElement {
  const box = document.createElement("div");
  box.style.width = "40px";
  document.body.append(box);
  return box;
}

// Two rendering updates are past the first paint.
async function growLate(box: HTMLElement): Promise<Animation> {
  await nextRenderingUpdate();
  await nextRenderingUpdate();
  return box.animate([{ width: "40px" }, { width: `${GROWN_WIDTH_PX}px` }], {
    duration: 100,
    fill: "forwards",
  });
}

const WAITS: readonly {
  readonly name: string;
  readonly measure: (box: HTMLElement) => Promise<DOMRect>;
}[] = [
  { name: "a box's measurement", measure: boxOf },
  {
    name: "a wait for one element",
    measure: async (box: HTMLElement): Promise<DOMRect> => {
      await settled(box);
      return boxOfNow(box);
    },
  },
];

describe("a settled page", () => {
  test.for(WAITS)(
    "$name includes growth that starts after the first paint",
    async ({ measure }) => {
      const box = appendBox();
      const growth = growLate(box);
      try {
        const { width } = await measure(box);

        expect(width).toBe(GROWN_WIDTH_PX);
      } finally {
        (await growth).cancel();
        box.remove();
      }
    },
  );
});
