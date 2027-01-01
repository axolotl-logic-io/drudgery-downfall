import { type ChangeEvent, type RefObject, useRef, useState } from "react";
import type { Refuse } from "@/web/features/passages/task-draft.ts";
import type { ValidateText } from "@/web/features/passages/task-editor.ts";

interface TaskText {
  readonly text: string;
  readonly setText: (text: string | ((current: string) => string)) => void;
  readonly invalid: string | undefined;
  readonly problem: string | undefined;
  readonly setProblem: Refuse;
  readonly clearProblem: () => void;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly write: (event: ChangeEvent<HTMLInputElement>) => void;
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
    clearProblem: clearProblems,
    inputRef,
    write,
    check,
    reset,
  };
}

export { useTaskText };
