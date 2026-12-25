import { t } from "#tests/shared/site-text.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";

function newPassageKindName(type: PassageKind): string {
  const kind = t(`passages.kinds.${type}`);
  const about = t(`grimoireOverview.newPassage.tiles.${type}`);
  return `${kind} ${about}`;
}

export { newPassageKindName };
