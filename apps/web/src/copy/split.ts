// The split dialog's words, for one kind of list item.
interface SplitCopy {
  readonly title: string;
  readonly description: string;
  // The heading over the item being split.
  readonly original: string;
  // The name of the group of new parts.
  readonly parts: string;
  readonly part: (number: number) => string;
  readonly removePart: (number: number) => string;
  readonly addPart: string;
  // How pasting several lines into a one-line part fills parts.
  readonly pasteHint: string;
  readonly submit: (count: number) => string;
  readonly cancel: string;
  readonly close: string;
  readonly failed: string;
}

export type { SplitCopy };
