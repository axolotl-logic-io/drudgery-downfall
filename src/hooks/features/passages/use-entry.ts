import {
  type ChangeEvent,
  type RefObject,
  type SubmitEvent,
  useRef,
  useState,
} from "react";
import type { Refuse } from "@/components/features/passages/task-draft.ts";
import type { ValidateText } from "@/components/features/passages/task-editor.ts";

// A field that adds tasks one after another: Enter or its button adds the text,
// then empties the field and keeps focus in it, so the next task can follow at
// once. A refused text stays, with the reason.
interface Entry {
  readonly text: string;
  readonly problem: string | undefined;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly change: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly submit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
}

function useEntry({
  validate,
  onAdd,
}: {
  readonly validate: ValidateText;
  readonly onAdd: (text: string, refuse: Refuse) => Promise<boolean>;
}): Entry {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | undefined>();
  const inputRef = useRef<HTMLInputElement>(null);
  function change(event: ChangeEvent<HTMLInputElement>): void {
    setText(event.currentTarget.value);
    setProblem(undefined);
  }
  async function submit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const checked = validate(text);
    if ("problem" in checked) {
      setProblem(checked.problem);
      inputRef.current?.focus();
      return;
    }
    setProblem(undefined);
    inputRef.current?.focus();
    if (await onAdd(checked.text, setProblem)) {
      // Keep what was typed while the task saved.
      setText((current) => {
        if (current === text) {
          return "";
        }
        return current;
      });
    }
    if (document.activeElement === document.body) {
      inputRef.current?.focus();
    }
  }
  return { text, problem, inputRef, change, submit };
}

export { useEntry };
