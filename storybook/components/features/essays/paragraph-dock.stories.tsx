import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  CURRENT_PARAGRAPH,
  INTRO_PARAGRAPH,
  NEXT_PARAGRAPH,
} from "#storybook/shared/essays.ts";
import { playOpen } from "#storybook/shared/play-open.ts";
import { ParagraphDock } from "@/components/features/essays/paragraph-dock.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";

// The paragraph editor's actions: the paragraphs before and after, the
// context to show around this one, and a citation. A phone keeps them at the
// foot of the screen.
const meta = preview.meta({
  component: ParagraphDock,
  args: {
    busy: false,
    view: {
      paragraphs: [INTRO_PARAGRAPH, CURRENT_PARAGRAPH, NEXT_PARAGRAPH],
      index: 1,
      current: CURRENT_PARAGRAPH,
    },
    onMove: fn(),
    onOpenPicker: fn(),
  },
});

export const BetweenParagraphs = meta.story({});

export const OnlyParagraph = meta.story({
  args: {
    view: {
      paragraphs: [CURRENT_PARAGRAPH],
      index: 0,
      current: CURRENT_PARAGRAPH,
    },
  },
});

export const Busy = meta.story({ args: { busy: true } });

export const ChoosingContext = meta.story({
  play: playOpen("dialog", COPY.context),
});
