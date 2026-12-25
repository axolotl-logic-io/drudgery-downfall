"use client";

import { type ChangeEvent, type ClipboardEvent, type JSX, useId } from "react";
import { Button } from "@/components/base/button.tsx";
import { FIELD_CONTROL } from "@/components/base/field-control-classes.ts";
import { Alert } from "@/components/base/form-message.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import type { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { formatCount } from "@/copy/shared/count.ts";

import type {
  Part,
  SplitParts,
} from "@/hooks/features/passages/use-split-parts.ts";

// The line breaks a task can't hold, with Windows' two characters as one.
const LINE_BREAK = /\r\n|[\r\n\u2028\u2029]/u;

// One part's number, field, problem and, beyond the first two, its remove
// button.
function SplitPart({
  copy,
  part,
  number,
  removable,
  disabled,
  onChange,
  onPaste,
  onRemove,
}: {
  readonly copy: typeof PASSAGES_COPY.split;
  readonly part: Part;
  readonly number: number;
  readonly removable: boolean;
  readonly disabled: boolean;
  readonly onChange: (key: number, text: string) => void;
  readonly onPaste: SplitParts["paste"];
  readonly onRemove: (key: number) => void;
}): JSX.Element {
  const inputId = useId();
  const problemId = useId();
  const { key } = part;
  function change(event: ChangeEvent<HTMLInputElement>): void {
    onChange(key, event.currentTarget.value);
  }
  function paste(event: ClipboardEvent<HTMLInputElement>): void {
    const lines = event.clipboardData
      .getData("text/plain")
      .split(LINE_BREAK)
      .filter((line) => line.trim() !== "");
    if (lines.length < 2) {
      return;
    }
    event.preventDefault();
    const { value, selectionStart, selectionEnd } = event.currentTarget;
    const [first = "", ...rest] = lines;
    const before = value.slice(0, selectionStart ?? value.length);
    onPaste(
      key,
      [before + first, ...rest].map((line) => line.trimStart()),
      value.slice(selectionEnd ?? value.length),
    );
  }
  function remove(): void {
    onRemove(key);
  }
  const describedBy: string | undefined =
    part.problem === undefined ? undefined : problemId;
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
        className={mergeClasses("col-start-2", FIELD_CONTROL)}
        value={part.text}
        onChange={change}
        onPaste={paste}
        aria-invalid={part.problem !== undefined}
        aria-describedby={describedBy}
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
