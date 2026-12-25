"use client";

import {
  type ChangeEvent,
  type JSX,
  type KeyboardEvent,
  type SubmitEvent,
  useState,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { parseAmount } from "@/components/features/tallies/amount.ts";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";

function focusField(input: HTMLInputElement | null): void {
  input?.focus();
  input?.select();
}

function TallyAmountForm({
  label,
  submit,
  initial = "",
  disabled,
  onSave,
  onClose,
}: {
  readonly label: string;
  readonly submit: string;
  readonly initial?: string;
  readonly disabled: boolean;
  readonly onSave: (amount: string) => void;
  readonly onClose: () => void;
}): JSX.Element {
  const [text, setText] = useState(initial);
  const [problem, setProblem] = useState<string | undefined>();
  function change(event: ChangeEvent<HTMLInputElement>): void {
    setText(event.currentTarget.value);
    setProblem(undefined);
  }
  function save(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const amount = parseAmount(text);
    if (amount === undefined) {
      setProblem(TALLIES_COPY.problems["invalid-amount"]);
      return;
    }
    onClose();
    onSave(amount);
  }
  function keyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  }
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={save}>
      <TextField
        wrapperClassName="min-w-0 flex-1 basis-40"
        ref={focusField}
        label={label}
        type="number"
        inputMode="decimal"
        step="any"
        value={text}
        onChange={change}
        onKeyDown={keyDown}
        error={problem}
        disabled={disabled}
      />
      <span className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" disabled={disabled}>
          {submit}
        </Button>
        <Button variant="link" onClick={onClose}>
          {TALLIES_COPY.cancel}
        </Button>
      </span>
    </form>
  );
}

export { TallyAmountForm };
