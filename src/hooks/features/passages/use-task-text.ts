import { type ChangeEvent, type RefObject, useRef, useState } from "react";
import type { Refuse } from "@/components/features/passages/task-draft.ts";
import type { ValidateText } from "@/components/features/passages/task-editor.ts";

// The text of a task that a form writes. Writing clears both reasons that the
// text was refused.
interface TaskText {
  readonly text: string;
  readonly setText: (text: string | ((current: string) => string)) => void;
  // Why the text can't be sent.
  readonly invalid: string | undefined;
  // Why the server refused it.
  readonly problem: string | undefined;
  readonly setProblem: Refuse;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly write: (event: ChangeEvent<HTMLInputElement>) => void;
  // The text to send. Undefined when it can't be sent: the field then takes
  // focus.
  readonly check: () => string | undefined;
  readonly reset: () => void;
}

function useTaskText(validate: ValidateText, initial = ""): TaskText {
  const [text, setText] = useState(initial);
  const [invalid, setInvalid] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | undefined>();
  const inputRef = useRef<HTMLInputElement>(null);
  function clearProblems(): void {
    setInvalid(undefined);
    setProblem(undefined);
  }
  function write(event: ChangeEvent<HTMLInputElement>): void {
    setText(event.currentTarget.value);
    clearProblems();
  }
  function check(): string | undefined {
    const checked = validate(text);
    if ("problem" in checked) {
      setInvalid(checked.problem);
      inputRef.current?.focus();
      return undefined;
    }
    clearProblems();
    return checked.text;
  }
  function reset(): void {
    setText(initial);
    clearProblems();
  }
  return {
    text,
    setText,
    invalid,
    problem,
    setProblem,
    inputRef,
    write,
    check,
    reset,
  };
}

export { useTaskText };
