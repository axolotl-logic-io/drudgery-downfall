import type { EditorOptions } from "@/components/features/passages/editable-list-contract.ts";
import { PASSAGES_COPY } from "@/copy/passages.ts";
import { TASK_TEXT } from "@/domain/passages/passage.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";

// How a task's text is edited and checked, in every passage kind.
const TASK_EDITOR: EditorOptions = {
  label: PASSAGES_COPY.editTask,
  save: PASSAGES_COPY.saveEdit,
  maxLength: TASK_LINE_MAX,
  validate: (value: string): ReturnType<EditorOptions["validate"]> => {
    const text = TASK_TEXT.safeParse(value).data;
    if (text === undefined) {
      return { problem: PASSAGES_COPY.changeProblems["invalid-text"] };
    }
    return { text };
  },
};

export { TASK_EDITOR };
