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
  | { readonly kind: "list"; readonly contents: readonly Task[] }
  | {
      readonly kind: "essay";
      readonly essay: ReturnType<typeof outlineSummary>;
    }
  | {
      readonly kind: "zotero";
      readonly references: readonly ZoteroReferenceSummary[];
    };

interface PassageSummary {
  readonly passage: Passage;
  readonly href: Route;
  readonly content: PassageContent;
}

type PinChanger = (passage: PassageId, pinned: boolean) => void;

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
