import { t } from "#tests/shared/site-text.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";

function quickAddPassageName(name: string, type: ListPassageKind): string {
  const hint = t(`grimoireOverview.newPassage.tiles.${type}`);
  return `${name} ${hint}`;
}

export { quickAddPassageName };
