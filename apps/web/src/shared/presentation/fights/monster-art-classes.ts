import type { Monster, MonsterId } from "@/shared/domain/fights/monsters.ts";

export const MONSTER_MASK: Readonly<Record<MonsterId, string>> = {
  skeleton: "mask-(--mask-skeleton)",
  ghoul: "mask-(--mask-ghoul)",
  draugr: "mask-(--mask-draugr)",
  revenant: "mask-(--mask-revenant)",
  wraith: "mask-(--mask-wraith)",
  lich: "mask-(--mask-lich)",
};

export const BADGE_MASK: Readonly<Record<Monster["badge"], string>> = {
  "alarm-clock": "mask-(--mask-alarm-clock)",
  sprint: "mask-(--mask-sprint)",
  "quill-ink": "mask-(--mask-quill-ink)",
};

export const MONSTER_INK = "text-monster-ink bg-monster-portrait";
