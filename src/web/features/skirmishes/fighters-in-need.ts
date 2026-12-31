import type { SkirmishFighter, SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";

/** Whether the next attack would kill someone who is alive. */
function isDoomed({ health }: Pick<SkirmishFighter, "health">, attack: number): boolean {
  return health > 0 && health <= attack;
}

/** The fighters whom a potion would save, and then the dead. */
function fightersInNeed({
  fighters,
  monster: { skirmish },
}: Pick<SkirmishView, "fighters" | "monster">): readonly SkirmishFighter[] {
  return [
    ...fighters.filter((fighter) => isDoomed(fighter, skirmish.attack)),
    ...fighters.filter(({ health }) => health === 0),
  ];
}

export { fightersInNeed, isDoomed };
