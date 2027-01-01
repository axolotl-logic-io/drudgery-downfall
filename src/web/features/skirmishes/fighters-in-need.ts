import type { SkirmishFighter, SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";

/** Whether the next attack would kill someone who is alive. */
function isDoomed(
  { health }: Pick<SkirmishFighter, "health">,
  attack: number | undefined,
): boolean {
  return attack !== undefined && health > 0 && health <= attack;
}

/**
 * What the next attack costs everyone. In a correspondence fight, it depends on
 * each fighter's own work, which the others can't see.
 */
function sharedAttack({
  schedule,
  monster,
}: Pick<SkirmishView, "schedule" | "monster">): number | undefined {
  return schedule && monster.attack;
}

/** The fighters whom a potion would save, and then the dead. */
function fightersInNeed(
  view: Pick<SkirmishView, "fighters" | "schedule" | "monster">,
): readonly SkirmishFighter[] {
  const { fighters } = view;
  const attack = sharedAttack(view);
  return [
    ...fighters.filter((fighter) => isDoomed(fighter, attack)),
    ...fighters.filter(({ health }) => health === 0),
  ];
}

export { fightersInNeed, isDoomed, sharedAttack };
