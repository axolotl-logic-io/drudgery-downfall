"use client";

import { type RefObject, useCallback, useRef, useState } from "react";
import { validateTaskText } from "@/components/features/passages/task-editor.ts";
import { SPLIT_PARTS } from "@/constants/features/passages/passages.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";

interface Part {
  readonly key: number;
  readonly text: string;
  readonly problem?: string | undefined;
}

interface SplitParts {
  readonly formRef: RefObject<HTMLFormElement | null>;
  readonly parts: readonly Part[];
  readonly change: (key: number, text: string) => void;
  // Puts the lines in the part and in new parts after it. The first line starts
  // with the part's text before the paste, and after is its text that follows.
  readonly paste: (
    key: number,
    lines: readonly string[],
    after: string,
  ) => void;
  // How many lines of the last such paste didn't fit.
  readonly notAdded: number;
  readonly add: () => void;
  readonly remove: (key: number) => void;
  // The parts' texts to save. Undefined when one is refused: each refused
  // part then shows why, and the first takes focus.
  readonly check: () => readonly string[] | undefined;
}

// The parts a split's form edits, at most SPLIT_PARTS.max of them. onWrite
// runs when the user types or pastes in one.
function useSplitParts({
  onWrite,
}: {
  readonly onWrite: () => void;
}): SplitParts {
  const formRef = useRef<HTMLFormElement>(null);
  const nextKeyRef = useRef<number>(SPLIT_PARTS.min);
  const focusNext = useNextFocus();
  const [parts, setParts] = useState<readonly Part[]>(() =>
    Array.from({ length: SPLIT_PARTS.min }, (_, key) => ({ key, text: "" })),
  );
  const [notAdded, setNotAdded] = useState(0);
  // A part added, removed, pasted into or found wrong takes focus, with the
  // caret at a place in its text if given.
  function focusPart(key: number | undefined, caret?: number): void {
    focusNext(() => {
      const field = formRef.current?.querySelector<HTMLInputElement>(
        `[data-part="${key}"]`,
      );
      if (caret !== undefined) {
        field?.setSelectionRange(caret, caret);
      }
      return field;
    });
  }
  const fresh = useCallback((partText: string): Part => {
    const key = nextKeyRef.current;
    nextKeyRef.current += 1;
    return { key, text: partText };
  }, []);
  function change(key: number, partText: string): void {
    onWrite();
    setParts((current) =>
      current.map((part) => {
        if (part.key !== key) {
          return part;
        }
        return { key, text: partText };
      }),
    );
  }
  // The first line goes in the part pasted into; each other line becomes a
  // part after it, in place of the empty parts that followed it. Later parts
  // with text stay, so the lines that don't fit are left out.
  function paste(key: number, lines: readonly string[], after: string): void {
    const index = parts.findIndex((part) => part.key === key);
    const later = parts.slice(index + 1).filter((part) => part.text !== "");
    const fitting = lines.slice(0, SPLIT_PARTS.max - index - later.length);
    const last = fitting.at(-1) ?? "";
    const [first = "", ...rest] = [...fitting.slice(0, -1), last + after].map(
      (line) => line.trimEnd(),
    );
    const added = rest.map(fresh);
    focusPart(added.at(-1)?.key ?? key, last.length);
    onWrite();
    setParts([
      ...parts.slice(0, index),
      { key, text: first },
      ...added,
      ...later,
    ]);
    setNotAdded(lines.length - fitting.length);
  }
  function add(): void {
    const part = fresh("");
    focusPart(part.key);
    setParts((current) => [...current, part].slice(0, SPLIT_PARTS.max));
  }
  function remove(key: number): void {
    const index = parts.findIndex((part) => part.key === key);
    const remaining = parts.filter((part) => part.key !== key);
    focusPart(remaining[Math.max(index - 1, 0)]?.key);
    setParts(remaining);
  }
  function check(): readonly string[] | undefined {
    const texts: string[] = [];
    const checked = parts.map(({ key, text }): Part => {
      const result = validateTaskText(text);
      if ("problem" in result) {
        return { key, text, problem: result.problem };
      }
      texts.push(result.text);
      return { key, text };
    });
    const refused = checked.find(({ problem }) => problem !== undefined);
    if (refused === undefined) {
      return texts;
    }
    focusPart(refused.key);
    setParts(checked);
    return undefined;
  }
  return { formRef, parts, change, paste, notAdded, add, remove, check };
}

export type { Part, SplitParts };
export { useSplitParts };
