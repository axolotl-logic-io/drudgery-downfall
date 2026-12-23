"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { FIGHT_PORTRAIT_STRETCH_CLASSES } from "@/components/features/fights/fight-classes.ts";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
import { MONSTER_INK } from "@/components/features/fights/monster-art-classes.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

const PLAIN_PORTRAIT =
  "aspect-square rounded-box border border-line bg-background";

// The monster's drawing. Beside a stat sheet it stands as a trading card,
// with Flee beneath it while the user can flee. A stretched portrait keeps
// its width and takes its card's height, as on the Badlands.
function FightPortrait({
  monster,
  showStatSheet,
  result,
  canFlee,
  busy,
  onFlee,
  stretch = false,
}: {
  readonly monster: Monster | undefined;
  readonly showStatSheet: boolean;
  readonly result: boolean;
  readonly canFlee: boolean;
  readonly busy: boolean;
  readonly onFlee: () => void;
  readonly stretch?: boolean;
}): JSX.Element | null {
  if (monster === undefined) {
    return null;
  }
  let figureLayout = "area-fight-portrait w-fight-portrait";
  let portraitStyle = PLAIN_PORTRAIT;
  let ink = "text-foreground";
  if (showStatSheet) {
    figureLayout =
      "aspect-trading-card h-full max-h-fight-illustration-max-height min-w-fight-illustration";
    portraitStyle = "min-h-0 flex-1";
    ink = MONSTER_INK;
    if (stretch === true) {
      figureLayout = FIGHT_PORTRAIT_STRETCH_CLASSES;
    }
  } else if (result) {
    figureLayout = "area-fight-portrait w-fight-portrait max-w-18";
    ink = "text-muted";
  }
  return (
    <div className={mergeClasses("flex flex-col", figureLayout)}>
      <div
        className={mergeClasses(
          "relative w-full p-2.5 has-[+button]:rounded-t-action has-[+button]:rounded-b-none has-[+button]:border-(length:--action-line-width) has-[+button]:border-line",
          portraitStyle,
          ink,
        )}
        data-testid="fight-portrait"
      >
        <MonsterArt monster={monster} />
      </div>
      {canFlee === true && (
        <Button
          attached={true}
          busy={busy}
          disabled={busy}
          onClick={onFlee}
          variant="secondary"
        >
          {FIGHTS_COPY.flee}
        </Button>
      )}
    </div>
  );
}

export { FightPortrait };
