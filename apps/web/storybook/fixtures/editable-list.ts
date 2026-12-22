import { fn } from "storybook/test";
import type {
  EditorOptions,
  SplitOptions,
} from "@/components/features/passages/editable-list-contract.ts";

// The editor and Split action of a task list, for stories of list rows.

const EDITOR: EditorOptions = {
  label: "Task",
  save: "Save task",
  maxLength: 500,
  validate: (text: string) => {
    if (text.trim() === "") {
      return { problem: "Enter the task." };
    }
    return { text: text.trim() };
  },
};

const SPLIT: SplitOptions = {
  copy: {
    title: "Split task",
    description: "Replace this task with smaller ones.",
    original: "Task",
    parts: "New tasks",
    part: (number: number) => `Task ${number}`,
    removePart: (number: number) => `Remove task ${number}`,
    addPart: "Add a task",
    pasteHint: "Paste several lines to fill several tasks.",
    submit: (count: number) => `Split into ${count} tasks`,
    cancel: "Cancel",
    close: "Close",
    failed: "The task could not be split.",
  },
  maxParts: 8,
  onSplit: fn(async () => true),
};

export { EDITOR, SPLIT };
