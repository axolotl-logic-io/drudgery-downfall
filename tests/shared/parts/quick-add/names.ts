import { t } from "#tests/shared/site-text.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";

function quickAddCollectionName(kind: ListPassageKind): string {
  const name = t(`passages.kinds.${kind}`);
  const hint = t(`quickAdd.tiles.${kind}`);
  return `${name} ${hint}`;
}

export { quickAddCollectionName };
