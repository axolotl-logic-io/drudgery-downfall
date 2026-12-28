import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { ZoteroReferenceSummary } from "@/domain/features/zotero/zotero-passage.ts";
import type { outlineSummary } from "@/shared/features/essays/outline.ts";
import type { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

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
  readonly href: ReturnType<typeof grimoirePath>;
  readonly content: PassageContent;
}

export type { PassageContent, PassageSummary };
