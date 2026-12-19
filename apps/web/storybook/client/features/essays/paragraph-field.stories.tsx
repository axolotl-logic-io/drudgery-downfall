import { createRef, type JSX } from "react";
import { fn } from "storybook/test";
import { ParagraphField } from "@/client/features/essays/paragraph-field.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  CITATION,
  CURRENT_PARAGRAPH,
  INTRO_PARAGRAPH,
} from "../../../fixtures/essays.ts";
import { StoryState } from "../../../fixtures/story-state.tsx";

const ACTIONS = { onCaret: fn(), onCitation: fn() };

function field(
  busy: boolean,
): (draft: string, onText: (text: string) => void) => JSX.Element {
  const fieldRef = createRef<HTMLDivElement>();
  return function paragraphField(
    draft: string,
    onText: (text: string) => void,
  ): JSX.Element {
    return (
      <ParagraphField
        draft={draft}
        citations={[CITATION]}
        selectedMarker={undefined}
        busy={busy}
        fieldRef={fieldRef}
        onCaret={ACTIONS.onCaret}
        onText={onText}
        onCitation={ACTIONS.onCitation}
      />
    );
  };
}

const WITH_CITATION = field(false);
const EMPTY = field(false);
const BUSY = field(true);

const meta = preview.meta({
  title: "Features/Essays/Paragraph Field",
  component: ParagraphField,
  tags: ["autodocs"],
});

export const WithCitation = meta.story({
  render: () => (
    <StoryState initial={CURRENT_PARAGRAPH.text} view={WITH_CITATION} />
  ),
});

export const Empty = meta.story({
  render: () => <StoryState initial="" view={EMPTY} />,
});

export const Busy = meta.story({
  render: () => <StoryState initial={INTRO_PARAGRAPH.text} view={BUSY} />,
});
