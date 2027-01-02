import { MONSTERS } from "@/data/features/fights/monsters.ts";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { Monster, MonsterId } from "@/domain/features/fights/monsters.ts";

interface Slaying {
  readonly monster: Pick<Monster, "id">;
}

function bestiaryOf(
  slayings: readonly Slaying[],
  lures: readonly MonsterId[],
): readonly BestiaryRow[] {
  return MONSTERS.map((monster) => ({
    monster,
    locked: !lures.includes(monster.id),
    slayings: slayings.filter((slaying) => slaying.monster.id === monster.id).length,
  }));
}

export { bestiaryOf };
