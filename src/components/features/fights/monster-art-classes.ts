import type { MonsterId } from "@/domain/features/fights/monsters.ts";

const MONSTER_MASK: Readonly<Record<MonsterId, string>> = {
  gnome: "mask-[url(/monsters/gnome.svg)]",
  glutton: "mask-[url(/monsters/glutton.svg)]",
  troglodyte: "mask-[url(/monsters/troglodyte.svg)]",
  parasite: "mask-[url(/monsters/parasite.svg)]",
  ifrit: "mask-[url(/monsters/ifrit.svg)]",
  daemon: "mask-[url(/monsters/daemon.svg)]",
};

const MONSTER_INK = "text-monster-ink bg-monster-portrait";

export { MONSTER_INK, MONSTER_MASK };
