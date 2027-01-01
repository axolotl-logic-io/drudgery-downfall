import type { MonsterId } from "@/domain/features/fights/monsters.ts";

// InlineMonsterArt sets the variable on a page that has the drawing in its HTML.
const MONSTER_MASK: Readonly<Record<MonsterId, string>> = {
  gnome: "mask-[image:var(--monster-art-gnome,url(/monsters/gnome.svg))]",
  glutton: "mask-[image:var(--monster-art-glutton,url(/monsters/glutton.svg))]",
  troglodyte: "mask-[image:var(--monster-art-troglodyte,url(/monsters/troglodyte.svg))]",
  parasite: "mask-[image:var(--monster-art-parasite,url(/monsters/parasite.svg))]",
  ifrit: "mask-[image:var(--monster-art-ifrit,url(/monsters/ifrit.svg))]",
  daemon: "mask-[image:var(--monster-art-daemon,url(/monsters/daemon.svg))]",
  minotaur: "mask-[image:var(--monster-art-minotaur,url(/monsters/minotaur.svg))]",
  cyclops: "mask-[image:var(--monster-art-cyclops,url(/monsters/cyclops.svg))]",
  hydra: "mask-[image:var(--monster-art-hydra,url(/monsters/hydra.svg))]",
};

const MONSTER_INK = "text-monster-ink bg-monster-portrait";

export { MONSTER_INK, MONSTER_MASK };
