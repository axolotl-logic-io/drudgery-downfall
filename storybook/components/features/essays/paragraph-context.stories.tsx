import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  CURRENT_PARAGRAPH,
  INTRO_PARAGRAPH,
  NEXT_PARAGRAPH,
} from "#storybook/shared/essays.ts";
import { playOpen } from "#storybook/shared/play-open.ts";
import {
  ContextParagraph,
  ContextSheet,
} from "@/components/features/essays/paragraph-context.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";

const meta = preview.meta({
  component: ContextParagraph,
  args: {
    paragraph: NEXT_PARAGRAPH,
    position: ESSAY_COPY.contextModes.after,
    busy: false,
    onOpen: fn(),
  },
});

export const Default = meta.story({});

export const NoSection = meta.story({
  args: { paragraph: INTRO_PARAGRAPH, position: undefined },
});

export const WithCitation = meta.story({
  args: {
    paragraph: CURRENT_PARAGRAPH,
    position: ESSAY_COPY.contextModes.before,
  },
});

export const Busy = meta.story({ args: { busy: true } });

export const Sheet = meta.story({
  render: () => <ContextSheet busy={false} />,
  play: playOpen("dialog"),
});
