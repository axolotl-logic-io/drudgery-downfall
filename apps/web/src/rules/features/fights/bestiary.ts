import { MONSTERS } from "@/data/features/fights/monsters.ts";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

interface Slaying {
  readonly monster: Pick<Monster, "id">;
}

// Every monster, with the user's slayings of it.
function bestiaryOf(
  slayings: readonly Slaying[],
  circle: number,
): readonly BestiaryRow[] {
  return MONSTERS.map((monster) => ({
    monster,
    locked: monster.circle > circle,
    slayings: slayings.filter((slaying) => slaying.monster.id === monster.id)
      .length,
  }));
}

export { bestiaryOf };
