import { type ChangeEvent, type RefObject, useRef, useState } from "react";
import type { ValidateText } from "@/web/features/passages/task-editor.ts";

interface TaskText {
  readonly text: string;
  readonly invalid: string | undefined;
  readonly clearInvalid: () => void;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly write: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly check: () => string | undefined;
  readonly reset: () => void;
}

function useTaskText(validate: ValidateText, initial = ""): TaskText {
  const [text, setText] = useState(initial);
  const [invalid, setInvalid] = useState<string | undefined>();
  const inputRef = useRef<HTMLInputElement>(null);
  function clearInvalid(): void {
    setInvalid(undefined);
  }
  function write(event: ChangeEvent<HTMLInputElement>): void {
    setText(event.currentTarget.value);
    clearInvalid();
  }
  function check(): string | undefined {
    const checked = validate(text);
    if ("problem" in checked) {
      setInvalid(checked.problem);
      inputRef.current?.focus();
      return undefined;
    }
    clearInvalid();
    return checked.text;
  }
  function reset(): void {
    setText(initial);
    clearInvalid();
  }
  return {
    text,
    invalid,
    clearInvalid,
    inputRef,
    write,
    check,
    reset,
  };
}

export { useTaskText };
