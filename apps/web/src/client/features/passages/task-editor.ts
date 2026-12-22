import { TASK_LINE_MAX, TASK_TEXT } from "@/shared/domain/passages/passage.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import type { EditorOptions } from "@/shared/presentation/ui/editable-list-contract.ts";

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
