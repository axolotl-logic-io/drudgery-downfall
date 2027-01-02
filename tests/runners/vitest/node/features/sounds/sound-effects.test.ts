import { describe, expect, test } from "vitest";
import { MONSTERS } from "@/data/features/fights/monsters.ts";
import { GOLD_DROP, WRITING_GOLD_DROP } from "@/data/features/potions/potions.ts";
import { goldSound } from "@/web/features/sounds/sound-effects.ts";

describe("the sound for gold", () => {
  test("is the smallest for as much as a hundred words can earn", () => {
    expect(goldSound(1)).toBe("small-gain");
    expect(goldSound(WRITING_GOLD_DROP.most)).toBe("small-gain");
  });

  test("is the middle one for as much as a check-off can earn", () => {
    expect(goldSound(WRITING_GOLD_DROP.most + 1)).toBe("middle-gain");
    expect(goldSound(GOLD_DROP.most)).toBe("middle-gain");
  });

  test("is the fullest for the largest prize", () => {
    const largest = Math.max(...MONSTERS.map(({ prize }) => prize));

    expect(goldSound(largest)).toBe("large-gain");
  });

  test("is nothing without new gold", () => {
    expect(goldSound(0)).toBeUndefined();
    expect(goldSound(-3)).toBeUndefined();
  });
});
