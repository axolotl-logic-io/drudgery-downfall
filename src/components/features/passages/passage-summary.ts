// One of a grimoire's passages as its Overview shows it, and the size the
// Overview gives it.
import type { Route } from "next";
import {
  shownCount,
  shownTasks,
} from "@/components/features/passages/passage-filters.ts";
import { splitReferences } from "@/components/features/zotero/reference-view.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { ZoteroReferenceSummary } from "@/domain/features/zotero/zotero-passage.ts";
import type { outlineSummary } from "@/util/features/essays/outline.ts";

type PassageContent =
  // Every task, done tasks too.
  | { readonly kind: "list"; readonly contents: readonly Task[] }
  | {
      readonly kind: "essay";
      readonly essay: ReturnType<typeof outlineSummary>;
    }
  | {
      readonly kind: "zotero";
      readonly references: readonly ZoteroReferenceSummary[];
    };

// One of the grimoire's passages, with what it holds and where it opens.
interface PassageSummary {
  readonly passage: Passage;
  readonly href: Route;
  readonly content: PassageContent;
}

// Pins or unpins a passage on its grimoire's Overview, for everyone in the
// grimoire.
type PinChanger = (passage: PassageId, pinned: boolean) => void;

// The passage's size beside its name: an essay's word count, a Zotero List
// passage's references outside Buried, and a task passage's size as its pinned
// section counts it.
function passageSize({ passage, content }: PassageSummary): string {
  switch (content.kind) {
    case "essay":
      return ESSAY_COPY.words(content.essay.words);
    case "zotero":
      return ZOTERO_COPY.list.count(
        splitReferences(content.references).open.length,
      );
    case "list":
      return GRIMOIRE_OVERVIEW_COPY.passageSize(
        passage.type,
        shownCount(passage, shownTasks(passage, content.contents)),
      );
    default:
      return content satisfies never;
  }
}

export type { PassageContent, PassageSummary, PinChanger };
export { passageSize };
