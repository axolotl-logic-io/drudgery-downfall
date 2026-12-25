import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { FIGHT_PORTRAIT_STRETCH_CLASSES } from "@/components/features/fights/fight-classes.ts";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
import { MONSTER_INK } from "@/components/features/fights/monster-art-classes.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

type PortraitVariant = "sheet" | "result";

const PORTRAIT_CLASSES: Readonly<
  Record<PortraitVariant, { readonly figure: string; readonly drawing: string }>
> = {
  sheet: {
    figure: FIGHT_PORTRAIT_STRETCH_CLASSES,
    drawing: `min-h-0 flex-1 ${MONSTER_INK}`,
  },
  result: {
    figure: "area-fight-portrait w-fight-portrait max-w-18",
    drawing:
      "aspect-square rounded-box border border-line bg-background text-muted",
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
          "relative w-full p-2.5 has-[+button]:rounded-t-action has-[+button]:rounded-b-none has-[+button]:border-(length:--action-line-width) has-[+button]:border-line",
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
