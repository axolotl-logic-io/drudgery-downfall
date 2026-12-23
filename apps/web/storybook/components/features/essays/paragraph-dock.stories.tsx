import { fn } from "storybook/test";
import { ParagraphDock } from "@/components/features/essays/paragraph-dock.tsx";
import type { ParagraphContext } from "@/hooks/features/essays/use-paragraph-context.ts";
import preview from "../../../../.storybook/preview.tsx";
import { INTRO_PARAGRAPH, NEXT_PARAGRAPH } from "../../../fixtures/essays.ts";

const CONTEXT: ParagraphContext = {
  previous: INTRO_PARAGRAPH,
  next: NEXT_PARAGRAPH,
  before: [],
  after: [],
  contextMode: "none",
  contextOpen: false,
  setContextOpen: fn(),
  selectContext: fn(),
};

// The paragraph editor's actions: the paragraphs before and after, the
// context to show around this one, and a citation. A phone keeps them at the
// foot of the screen.
const meta = preview.meta({
  component: ParagraphDock,
  tags: ["autodocs"],
  args: {
    busy: false,
    context: CONTEXT,
    movePrevious: fn(),
    moveNext: fn(),
    openPicker: fn(),
  },
});

export const BetweenParagraphs = meta.story({});

export const OnlyParagraph = meta.story({
  args: { context: { ...CONTEXT, previous: undefined, next: undefined } },
});

export const Busy = meta.story({ args: { busy: true } });

export const ChoosingContext = meta.story({
  args: { context: { ...CONTEXT, contextMode: "both", contextOpen: true } },
});
