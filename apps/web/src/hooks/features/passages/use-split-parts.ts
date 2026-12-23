"use client";

import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { EditorOptions } from "@/components/features/passages/editable-list-contract.ts";

// The fewest parts a split makes: fewer would only be an edit.
const FEWEST_PARTS = 2;

interface Part {
  readonly key: number;
  readonly text: string;
  readonly problem?: string | undefined;
}

interface SplitParts {
  readonly formRef: RefObject<HTMLFormElement | null>;
  readonly parts: readonly Part[];
  readonly change: (key: number, text: string) => void;
  readonly paste: (key: number, lines: readonly string[]) => void;
  readonly add: () => void;
  readonly remove: (key: number) => void;
  // The parts' texts to save. Undefined when one is refused: each refused
  // part then shows why, and the first takes focus.
  readonly check: () => readonly string[] | undefined;
}

// The parts a split's form edits, at most maxParts of them. onWrite runs
// when the user types or pastes in one.
function useSplitParts({
  maxParts,
  validate,
  onWrite,
}: {
  readonly maxParts: number;
  readonly validate: EditorOptions["validate"];
  readonly onWrite: () => void;
}): SplitParts {
  const formRef = useRef<HTMLFormElement>(null);
  const nextKeyRef = useRef(FEWEST_PARTS);
  const focusRef = useRef<number | undefined>(undefined);
  const [parts, setParts] = useState<readonly Part[]>(() =>
    Array.from({ length: FEWEST_PARTS }, (_, key) => ({ key, text: "" })),
  );
  // A part added, removed, pasted into or found wrong takes focus.
  useLayoutEffect(() => {
    const key = focusRef.current;
    if (parts.length === 0 || key === undefined) {
      return;
    }
    focusRef.current = undefined;
    formRef.current
      ?.querySelector<HTMLElement>(`[data-part="${key}"]`)
      ?.focus();
  }, [parts]);
  const fresh = useCallback((partText: string): Part => {
    const key = nextKeyRef.current;
    nextKeyRef.current += 1;
    return { key, text: partText };
  }, []);
  const change = useCallback(
    (key: number, partText: string): void => {
      onWrite();
      setParts((current) =>
        current.map((part) => {
          if (part.key !== key) {
            return part;
          }
          return { key, text: partText };
        }),
      );
    },
    [onWrite],
  );
  // The first line goes in the part pasted into; each other line becomes a
  // part after it, in place of the empty parts that followed it.
  const paste = useCallback(
    (key: number, lines: readonly string[]): void => {
      const index = parts.findIndex((part) => part.key === key);
      const [first = "", ...rest] = lines;
      const added = rest.map(fresh);
      const next = [
        ...parts.slice(0, index),
        { key, text: first },
        ...added,
        ...parts.slice(index + 1).filter((part) => part.text !== ""),
      ];
      while (next.length < FEWEST_PARTS) {
        next.push(fresh(""));
      }
      const kept = next.slice(0, maxParts);
      // The last pasted line takes focus, or the last part if it was cut.
      focusRef.current =
        kept[Math.min(index + added.length, kept.length - 1)]?.key;
      onWrite();
      setParts(kept);
    },
    [fresh, maxParts, onWrite, parts],
  );
  const add = useCallback((): void => {
    const part = fresh("");
    focusRef.current = part.key;
    setParts((current) => [...current, part].slice(0, maxParts));
  }, [fresh, maxParts]);
  const remove = useCallback(
    (key: number): void => {
      const index = parts.findIndex((part) => part.key === key);
      const remaining = parts.filter((part) => part.key !== key);
      focusRef.current = remaining[Math.max(index - 1, 0)]?.key;
      setParts(remaining);
    },
    [parts],
  );
  const check = useCallback((): readonly string[] | undefined => {
    const texts: string[] = [];
    const checked = parts.map(({ key, text }): Part => {
      const result = validate(text);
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
    focusRef.current = refused.key;
    setParts(checked);
    return undefined;
  }, [parts, validate]);
  return { formRef, parts, change, paste, add, remove, check };
}

export type { Part };
export { FEWEST_PARTS, useSplitParts };
