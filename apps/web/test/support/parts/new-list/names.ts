import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";

function newPassageKindName(type: PassageKind): string {
  return `${PASSAGES_COPY.kinds[type]} ${GRIMOIRE_OVERVIEW_COPY.newPassage.tiles(type)}`;
}

export { newPassageKindName };
