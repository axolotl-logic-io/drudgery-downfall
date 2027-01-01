import type { JSX } from "react";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import cyclops from "../../../../public/monsters/cyclops.svg" with { type: "text" };
import daemon from "../../../../public/monsters/daemon.svg" with { type: "text" };
import glutton from "../../../../public/monsters/glutton.svg" with { type: "text" };
import gnome from "../../../../public/monsters/gnome.svg" with { type: "text" };
import hydra from "../../../../public/monsters/hydra.svg" with { type: "text" };
import ifrit from "../../../../public/monsters/ifrit.svg" with { type: "text" };
import minotaur from "../../../../public/monsters/minotaur.svg" with { type: "text" };
import parasite from "../../../../public/monsters/parasite.svg" with { type: "text" };
import troglodyte from "../../../../public/monsters/troglodyte.svg" with { type: "text" };

const DRAWINGS: Readonly<Record<MonsterId, string>> = {
  gnome,
  glutton,
  troglodyte,
  parasite,
  ifrit,
  daemon,
  minotaur,
  cyclops,
  hydra,
};

/**
 * Puts a monster's drawing in the page's HTML, for a page where the drawing is
 * the largest thing to see. Otherwise the browser asks for it only after the
 * page's first paint. Use it on the server, to keep the drawings out of the
 * scripts.
 */
function InlineMonsterArt({ monster }: { readonly monster: MonsterId }): JSX.Element {
  const drawing = encodeURIComponent(DRAWINGS[monster]);
  return <style>{`:root{--monster-art-${monster}:url("data:image/svg+xml,${drawing}")}`}</style>;
}

export { InlineMonsterArt };
