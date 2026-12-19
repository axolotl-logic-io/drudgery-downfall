import type { Monster, MonsterId } from "@/shared/domain/fights/monsters.ts";

export const MONSTER_MASK: Readonly<Record<MonsterId, string>> = {
  skeleton: "mask-[url(/monsters/skeleton.svg)]",
  ghoul: "mask-[url(/monsters/ghoul.svg)]",
  draugr: "mask-[url(/monsters/draugr.svg)]",
  revenant: "mask-[url(/monsters/revenant.svg)]",
  wraith: "mask-[url(/monsters/wraith.svg)]",
  lich: "mask-[url(/monsters/lich.svg)]",
};

export const BADGE_MASK: Readonly<Record<Monster["badge"], string>> = {
  "alarm-clock": "mask-[url(/monsters/alarm-clock.svg)]",
  sprint: "mask-[url(/monsters/sprint.svg)]",
  "quill-ink": "mask-[url(/monsters/quill-ink.svg)]",
};

export const MONSTER_INK = "text-monster-ink bg-monster-portrait";
