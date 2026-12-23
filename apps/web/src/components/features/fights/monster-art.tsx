import type { JSX } from "react";
import { MONSTER_MASK } from "@/components/features/fights/monster-art-classes.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

// The monster's name beside the drawing gives it its meaning.
function MonsterArt({
  monster,
  variant = "portrait",
  label,
}: {
  readonly monster: Pick<Monster, "id">;
  readonly variant?: "portrait" | "tile" | "feedback";
  readonly label?: string;
}): JSX.Element {
  let sizing = "size-full";
  if (variant === "tile") {
    sizing = "absolute inset-4 size-auto";
  } else if (variant === "feedback") {
    sizing = "size-3.5 shrink-0 max-fight-feedback:sr-only";
  }
  const className = `block mask-contain mask-center mask-no-repeat supports-[mask:none]:bg-current ${MONSTER_MASK[monster.id]} ${sizing}`;
  if (label !== undefined) {
    return (
      <span
        aria-label={label}
        className={className}
        data-monster={monster.id}
        role="img"
      />
    );
  }
  return (
    <span aria-hidden="true" className={className} data-monster={monster.id} />
  );
}

export { MonsterArt };
