import type { JSX, ReactNode } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { FIGHT_PORTRAIT_STRETCH_CLASSES } from "@/web/features/fights/fight-classes.ts";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { MONSTER_INK } from "@/web/features/fights/monster-art-classes.ts";

type PortraitVariant = "sheet" | "result";

const PORTRAIT_CLASSES: Readonly<
  Record<PortraitVariant, { readonly figure: string; readonly drawing: string }>
> = {
  sheet: {
    figure: FIGHT_PORTRAIT_STRETCH_CLASSES,
    // Beside a long card, the art stays next to the monster's name.
    drawing: `min-h-0 flex-1 *:max-h-60 ${MONSTER_INK}`,
  },
  result: {
    figure: FIGHT_PORTRAIT_STRETCH_CLASSES,
    drawing: "min-h-0 flex-1 border-e border-line-soft bg-background text-muted",
  },
};

function FightPortrait({
  monster,
  variant,
  children,
}: {
  readonly monster: Monster;
  readonly variant: PortraitVariant;
  readonly children?: ReactNode;
}): JSX.Element {
  const { figure, drawing } = PORTRAIT_CLASSES[variant];
  return (
    <div className={mergeClasses("flex flex-col", figure)}>
      <div
        className={mergeClasses(
          "relative w-full p-2.5 has-[+[data-button]]:rounded-t-action has-[+[data-button]]:rounded-b-none has-[+[data-button]]:border-(length:--action-line-width) has-[+[data-button]]:border-line",
          drawing,
        )}
      >
        <MonsterArt monster={monster} />
      </div>
      {children}
    </div>
  );
}

export { FightPortrait };
