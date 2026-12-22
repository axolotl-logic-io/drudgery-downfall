import { describe, expect, test } from "vitest";
import { settle } from "../../support/stable/in-page.ts";

async function afterFrames(frames: number): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
  if (frames > 1) {
    await afterFrames(frames - 1);
  }
}

describe("in-page browser operations", () => {
  test("settling includes an animation started after the first paint", async () => {
    const panel = document.createElement("div");
    document.body.append(panel);
    const startFrame = 3;
    const animationDuration = 100;
    const start = afterFrames(startFrame).then(() =>
      panel.animate([{ opacity: 0 }, { opacity: 0.5 }], {
        duration: animationDuration,
        fill: "forwards",
      }),
    );
    try {
      await settle({ target: panel });

      expect(getComputedStyle(panel).opacity).toBe("0.5");
    } finally {
      (await start).cancel();
      panel.remove();
    }
  });
});
