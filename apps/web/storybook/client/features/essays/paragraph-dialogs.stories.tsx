import type { JSX } from "react";
import { fn } from "storybook/test";
import type { ContextMode } from "@/client/features/essays/paragraph-context-state.ts";
import {
  ParagraphCitationDialog,
  ParagraphContextSheet,
  ParagraphLeaveDialog,
  ParagraphMoveDialog,
} from "@/client/features/essays/paragraph-dialogs.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { keepFocus } from "../../../fixtures/callbacks.ts";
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
      restoreFocus={keepFocus}
    />
  );
}

const meta = preview.meta({
  title: "Features/Essays/Paragraph Dialogs",
  component: ParagraphCitationDialog,
  tags: ["autodocs"],
  args: {
    sheet: { kind: "picker" },
    citation: undefined,
    collections: COLLECTIONS,
    close: fn(),
    restoreFocus: keepFocus,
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
      restoreFocus={keepFocus}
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
