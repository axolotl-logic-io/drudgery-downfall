"use client";

import {
  type ChangeEvent,
  type JSX,
  type KeyboardEvent,
  type RefObject,
  useCallback,
  useRef,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { SEARCH_COPY } from "@/copy/shared/search.ts";

function SearchField({
  label,
  frame = "standard",
  placeholder = label,
  shortcut,
  inputRef,
  value,
  onValueChange,
}: {
  readonly frame?: "standard" | "grimoires";
  readonly label: string;
  readonly placeholder?: string;
  readonly shortcut?: string;
  readonly inputRef?: RefObject<HTMLInputElement | null>;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
}): JSX.Element {
  const ownRef = useRef<HTMLInputElement>(null);
  const type = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      onValueChange(event.currentTarget.value);
    },
    [onValueChange],
  );
  const clear = useCallback((): void => {
    onValueChange("");
    (inputRef?.current ?? ownRef.current)?.focus();
  }, [inputRef, onValueChange]);
  const clearOnEscape = useCallback(
    (event: KeyboardEvent<HTMLInputElement>): void => {
      if (event.key === "Escape" && event.currentTarget.value !== "") {
        event.preventDefault();
        onValueChange("");
      }
    },
    [onValueChange],
  );
  return (
    <search
      className={mergeClasses(
        "rounded-control flex min-w-0 flex-1 items-center gap-2.5 border border-line bg-field ps-3 pe-1 text-muted focus-within:border-primary focus-within:text-foreground focus-within:ring-2 focus-within:ring-primary/25",
        frame === "grimoires" && "shadow-control",
      )}
    >
      <Icon name="search" />
      <input
        aria-label={label}
        aria-keyshortcuts={shortcut}
        autoComplete="off"
        className="min-h-target min-w-0 flex-1 bg-transparent text-foreground placeholder:text-muted focus-visible:outline-hidden [&::-webkit-search-cancel-button]:appearance-none"
        onChange={type}
        onKeyDown={clearOnEscape}
        placeholder={placeholder}
        ref={inputRef ?? ownRef}
        type="search"
        value={value}
      />
      {value === "" && shortcut !== undefined && (
        <kbd className="me-2 rounded-control border border-line px-1.5 font-mono text-xs text-muted">
          {shortcut}
        </kbd>
      )}
      {value !== "" && (
        <Button
          variant="icon"
          icon="close"
          size="sm"
          label={SEARCH_COPY.clear}
          onClick={clear}
        />
      )}
    </search>
  );
}

export { SearchField };
