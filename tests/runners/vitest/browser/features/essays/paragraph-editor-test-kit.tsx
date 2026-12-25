import type { ComponentProps, JSX } from "react";
import {
  sampleGrimoireId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import type {
  ParagraphEditorView,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";

type EditorProps = ComponentProps<typeof ParagraphEditor>;

const ESSAY_ADDRESS = {
  grimoireId: sampleGrimoireId(),
  essayId: samplePassageId(),
};
const ESSAY_TITLE = "Rivers Remembered";

// The editor open on current, the essay's one paragraph. Pass each value that
// the test needs to differ.
function paragraphEditor(
  current: ParagraphView,
  view: Partial<ParagraphEditorView> = {},
  props: Partial<Pick<EditorProps, "address" | "target">> = {},
): JSX.Element {
  return (
    <ParagraphEditor
      address={props.address ?? ESSAY_ADDRESS}
      title={ESSAY_TITLE}
      target={props.target ?? { id: current.id }}
      view={{
        paragraphs: [current],
        current,
        index: 0,
        section: current.section,
        sectionId: null,
        sections: [],
        canJoin: false,
        collections: [],
        ...view,
      }}
    />
  );
}

export { ESSAY_ADDRESS, ESSAY_TITLE, paragraphEditor };
