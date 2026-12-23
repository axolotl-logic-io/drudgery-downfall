import type { Citation } from "@/domain/features/essays/citation.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";

type ExportCitation = Pick<
  Citation,
  "id" | "ownText" | "defaultText" | "entry"
> & {
  readonly workKey: string;
};

type EssayBlock =
  | {
      readonly id: NodeId;
      readonly kind: "section";
      readonly depth: number;
      readonly text: string;
    }
  | { readonly id: NodeId; readonly kind: "paragraph"; readonly text: string };

interface EssayExport {
  readonly title: string;
  readonly body: readonly EssayBlock[];
  readonly omitted: readonly string[];
  readonly worksCited: readonly {
    readonly key: string;
    readonly entry: WorksCitedEntry;
  }[];
}

export type { EssayBlock, EssayExport, ExportCitation };
