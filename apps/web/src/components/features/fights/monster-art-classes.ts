import type { Monster, MonsterId } from "@/domain/features/fights/monsters.ts";

export const MONSTER_MASK: Readonly<Record<MonsterId, string>> = {
  gnome: "mask-[url(/monsters/gnome.svg)]",
  glutton: "mask-[url(/monsters/glutton.svg)]",
  troglodyte: "mask-[url(/monsters/troglodyte.svg)]",
  parasite: "mask-[url(/monsters/parasite.svg)]",
  ifrit: "mask-[url(/monsters/ifrit.svg)]",
  daemon: "mask-[url(/monsters/daemon.svg)]",
};

export const BADGE_MASK: Readonly<Record<Monster["badge"], string>> = {
  "alarm-clock": "mask-[url(/monsters/alarm-clock.svg)]",
  sprint: "mask-[url(/monsters/sprint.svg)]",
  "quill-ink": "mask-[url(/monsters/quill-ink.svg)]",
};

export const MONSTER_INK = "text-monster-ink bg-monster-portrait";
