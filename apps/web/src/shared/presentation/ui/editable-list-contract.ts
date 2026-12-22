import type { SplitCopy } from "@/shared/presentation/copy/split.ts";

interface EditorOptions {
  readonly label: string;
  readonly save: string;
  readonly maxLength: number;
  readonly validate: (text: string) => { text: string } | { problem: string };
}

// A row's Split action: its words, the most parts it takes, and the save that
// replaces the item with its parts.
interface SplitOptions {
  readonly copy: SplitCopy;
  readonly maxParts: number;
  readonly onSplit: (texts: readonly string[]) => Promise<boolean>;
}

export type { EditorOptions, SplitOptions };
