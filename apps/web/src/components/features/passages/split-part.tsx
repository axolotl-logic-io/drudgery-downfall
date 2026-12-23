"use client";

import {
  type ChangeEvent,
  type ClipboardEvent,
  type JSX,
  useCallback,
  useId,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { FIELD_CONTROL } from "@/components/base/field-control-classes.ts";
import { Alert } from "@/components/base/form-message.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import type {
  EditorOptions,
  SplitOptions,
} from "@/components/features/passages/editable-list-contract.ts";
import { formatCount } from "@/copy/shared/count.ts";

import type { Part } from "@/hooks/features/passages/use-split-parts.ts";

const LINE_BREAK = /\r?\n/u;

// One part's number, field, problem and, beyond the first two, its remove
// button.
function SplitPart({
  part,
  number,
  editor,
  copy,
  removable,
  disabled,
  onChange,
  onPaste,
  onRemove,
}: {
  readonly part: Part;
  readonly number: number;
  readonly editor: EditorOptions;
  readonly copy: SplitOptions["copy"];
  readonly removable: boolean;
  readonly disabled: boolean;
  readonly onChange: (key: number, text: string) => void;
  readonly onPaste: (key: number, lines: readonly string[]) => void;
  readonly onRemove: (key: number) => void;
}): JSX.Element {
  const inputId = useId();
  const problemId = useId();
  const { key } = part;
  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      onChange(key, event.currentTarget.value);
    },
    [key, onChange],
  );
  const paste = useCallback(
    (event: ClipboardEvent<HTMLInputElement>): void => {
      const lines = event.clipboardData
        .getData("text/plain")
        .split(LINE_BREAK)
        .map((line) => line.trim())
        .filter((line) => line !== "");
      if (lines.length < 2) {
        return;
      }
      event.preventDefault();
      onPaste(key, lines);
    },
    [key, onPaste],
  );
  const remove = useCallback((): void => {
    onRemove(key);
  }, [key, onRemove]);
  let describedBy: string | undefined;
  if (part.problem !== undefined) {
    describedBy = problemId;
  }
  return (
    <li className="relative grid grid-cols-split-part items-start gap-x-2 gap-y-1">
      <span
        className="col-start-1 flex h-target items-center justify-center"
        aria-hidden="true"
      >
        <span className="grid size-7 place-items-center rounded-full border border-line bg-surface font-heading text-sm leading-none font-semibold text-accent">
          {formatCount(number)}
        </span>
      </span>
      <label className="sr-only" htmlFor={inputId}>
        {copy.part(number)}
      </label>
      <input
        id={inputId}
        data-part={key}
        className={mergeClasses("col-start-2 min-h-target", FIELD_CONTROL)}
        value={part.text}
        onChange={change}
        onPaste={paste}
        aria-invalid={part.problem !== undefined}
        aria-describedby={describedBy}
        maxLength={editor.maxLength * 2}
        autoComplete="off"
        disabled={disabled}
      />
      {removable === true && (
        <Button
          variant="icon"
          tone="danger"
          className="col-start-3"
          label={copy.removePart(number)}
          icon="close"
          onClick={remove}
          disabled={disabled}
        />
      )}
      {part.problem !== undefined && (
        <Alert
          className="col-start-2 -col-end-1"
          id={problemId}
          variant="inline"
        >
          {part.problem}
        </Alert>
      )}
    </li>
  );
}

export { SplitPart };
