import type { Passage, PassageKind } from "@/domain/features/passages/passage.ts";
import type { Translate } from "@/i18n/translate.ts";

/** Names the messages that call a collection's items habits, tasks or tallies. */
function itemWords(kind: PassageKind): "habitWords" | "taskWords" | "tallyWords" {
  switch (kind) {
    case "habit":
      return "habitWords";
    case "tally":
      return "tallyWords";
    default:
      return "taskWords";
  }
}

/** An essay or a Zotero List has its own name. A collection has the name of its kind. */
function passageName(t: Translate, { name, type }: Pick<Passage, "name" | "type">): string {
  return name ?? t(`passages.kinds.${type}`);
}

export { itemWords, passageName };
