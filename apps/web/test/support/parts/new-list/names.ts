import type { PassageKind } from "@/passages/passage.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/ui/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/ui/copy/passages.ts";

function newPassageKindName(type: PassageKind): string {
  return `${PASSAGES_COPY.kinds[type]} ${GRIMOIRE_OVERVIEW_COPY.newPassage.tiles(type)}`;
}

export { newPassageKindName };
