"use client";

import { useTranslations } from "next-intl";
import type { ChangeEvent, ClipboardEvent, JSX } from "react";
import { Button } from "@/client/base/button.tsx";
import { FIELD_CONTROL } from "@/client/base/field-control-classes.ts";
import { Alert } from "@/client/base/form-message.tsx";
import { mergeClasses } from "@/client/base/merge-classes.ts";
import type {
  Part,
  SplitParts,
} from "@/client/features/passages/use-split-parts.ts";
import type { itemWords } from "@/client/shared/features/passages/item-words.ts";
import { useFieldIds } from "@/client/shared/use-field-ids.ts";
import { formatCount } from "@/client/shared/utils/count.ts";
import { LINE_BREAK } from "@/domain/shared/one-line-text.ts";

function SplitPart({
  words,
  part,
  number,
  removable,
  disabled,
  onChange,
  onPaste,
  onRemove,
}: {
  readonly words: ReturnType<typeof itemWords>;
  readonly part: Part;
  readonly number: number;
  readonly removable: boolean;
  readonly disabled: boolean;
  readonly onChange: (key: number, text: string) => void;
  readonly onPaste: SplitParts["paste"];
  readonly onRemove: (key: number) => void;
}): JSX.Element {
  const t = useTranslations();
  const { errorId, wiring } = useFieldIds({ error: part.problem });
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
      <label className="sr-only" htmlFor={wiring.id}>
        {t(`${words}.split.part`, { number })}
      </label>
      <input
        {...wiring}
        data-part={key}
        className={mergeClasses("col-start-2", FIELD_CONTROL)}
        value={part.text}
        onChange={change}
        onPaste={paste}
        autoComplete="off"
        disabled={disabled}
      />
      {removable === true && (
        <Button
          variant="icon"
          tone="danger"
          className="col-start-3"
          label={t(`${words}.split.removePart`, { number })}
          icon="close"
          onClick={remove}
          disabled={disabled}
        />
      )}
      {part.problem !== undefined && (
        <Alert className="col-start-2 -col-end-1" id={errorId} variant="inline">
          {part.problem}
        </Alert>
      )}
    </li>
  );
}

export { SplitPart };
