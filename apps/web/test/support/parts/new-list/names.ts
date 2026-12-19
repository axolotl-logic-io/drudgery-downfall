import type { PassageKind } from "@/shared/domain/passages/passage.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";

function newPassageKindName(type: PassageKind): string {
  return `${PASSAGES_COPY.kinds[type]} ${GRIMOIRE_OVERVIEW_COPY.newPassage.tiles(type)}`;
}

export { newPassageKindName };
