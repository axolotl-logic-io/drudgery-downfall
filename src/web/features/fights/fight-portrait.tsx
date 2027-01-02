import type { JSX, ReactNode } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { FIGHT_PORTRAIT_STRETCH_CLASSES } from "@/web/features/fights/fight-classes.ts";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { MONSTER_INK } from "@/web/features/fights/monster-art-classes.ts";

// Beside a long card, the art stays next to the monster's name.
const DRAWING_CLASSES = `min-h-0 flex-1 *:max-h-60 ${MONSTER_INK}`;

function FightPortrait({
  monster,
  children,
}: {
  readonly monster: Monster;
  readonly children?: ReactNode;
}): JSX.Element {
  return (
    <div className={mergeClasses("flex flex-col", FIGHT_PORTRAIT_STRETCH_CLASSES)}>
      <div
        className={mergeClasses(
          "relative w-full p-2.5 has-[+[data-button]]:rounded-t-action has-[+[data-button]]:rounded-b-none has-[+[data-button]]:border-(length:--action-line-width) has-[+[data-button]]:border-line",
          DRAWING_CLASSES,
        )}
      >
        <MonsterArt monster={monster} />
      </div>
      {children}
    </div>
  );
}

export { FightPortrait };
