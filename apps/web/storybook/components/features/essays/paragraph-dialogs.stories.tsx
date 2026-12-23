import type { JSX } from "react";
import { fn } from "storybook/test";
import {
  ParagraphCitationDialog,
  ParagraphContextSheet,
  ParagraphLeaveDialog,
  ParagraphMoveDialog,
} from "@/components/features/essays/paragraph-dialogs.tsx";
import type { ContextMode } from "@/hooks/features/essays/use-paragraph-context.ts";
import preview from "../../../../.storybook/preview.tsx";
import { shouldReturnFocus } from "../../../fixtures/callbacks.ts";
import {
  CITATION,
  CITATION_MARKER,
  COLLECTIONS,
  CURRENT_PARAGRAPH,
  SECTION_ID,
  SECTIONS,
} from "../../../fixtures/essays.ts";
import { StoryState } from "../../../fixtures/story-state.tsx";

const ACTIONS = {
  close: fn(),
  discard: fn(),
  dismiss: fn(),
  openChange: fn(),
  saveAndLeave: fn(),
  submit: fn(),
};

const START_MODE: ContextMode = "before";

function contextSheet(
  mode: ContextMode,
  select: (next: ContextMode) => void,
): JSX.Element {
  return (
    <ParagraphContextSheet
      busy={false}
      mode={mode}
      open={true}
      onOpenChange={ACTIONS.openChange}
      select={select}
    />
  );
}

function moveDialog(problem: string): JSX.Element {
  return (
    <ParagraphMoveDialog
      paragraph={CURRENT_PARAGRAPH}
      sectionId={SECTION_ID}
      sections={SECTIONS}
      busy={false}
      problem={problem}
      submit={ACTIONS.submit}
      close={ACTIONS.close}
      restoreFocus={shouldReturnFocus}
    />
  );
}

const meta = preview.meta({
  component: ParagraphCitationDialog,
  tags: ["autodocs"],
  args: {
    sheet: { kind: "picker" },
    citation: undefined,
    collections: COLLECTIONS,
    close: fn(),
    restoreFocus: shouldReturnFocus,
    choose: fn(),
    done: fn(),
    remove: fn(),
    replace: fn(),
  },
});

export const CitationPicker = meta.story({});

export const CitationDetails = meta.story({
  args: {
    sheet: { kind: "details", marker: CITATION_MARKER },
    citation: CITATION,
  },
});

export const Leave = meta.story({
  render: () => (
    <ParagraphLeaveDialog
      busy={false}
      dismiss={ACTIONS.dismiss}
      restoreFocus={shouldReturnFocus}
      discard={ACTIONS.discard}
      saveAndLeave={ACTIONS.saveAndLeave}
    />
  ),
});

export const Move = meta.story({
  render: () => moveDialog(""),
});

export const MoveProblem = meta.story({
  render: () =>
    moveDialog("Someone else moved this paragraph. Reload to see the change."),
});

export const ContextSheet = meta.story({
  render: () => <StoryState initial={START_MODE} view={contextSheet} />,
});
