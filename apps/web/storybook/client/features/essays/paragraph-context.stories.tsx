import type { JSX } from "react";
import { fn } from "storybook/test";
import {
  ContextParagraph,
  ContextSheet,
} from "@/client/features/essays/paragraph-context.tsx";
import type { ContextMode } from "@/client/features/essays/paragraph-context-state.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  CURRENT_PARAGRAPH,
  INTRO_PARAGRAPH,
  NEXT_PARAGRAPH,
} from "../../../fixtures/essays.ts";
import { StoryState } from "../../../fixtures/story-state.tsx";

const START_MODE: ContextMode = "both";
const openChange = fn();

function contextSheet(
  mode: ContextMode,
  select: (next: ContextMode) => void,
): JSX.Element {
  return (
    <ContextSheet
      trigger={<Button variant="secondary">Context</Button>}
      open={true}
      onOpenChange={openChange}
      mode={mode}
      select={select}
    />
  );
}

const meta = preview.meta({
  title: "Features/Essays/Paragraph Context",
  component: ContextParagraph,
  tags: ["autodocs"],
  args: {
    paragraph: NEXT_PARAGRAPH,
    position: "Next",
    busy: false,
    open: fn(),
  },
});

export const Default = meta.story({});

export const NoSection = meta.story({
  args: { paragraph: INTRO_PARAGRAPH, position: undefined },
});

export const WithCitation = meta.story({
  args: { paragraph: CURRENT_PARAGRAPH, position: "Previous" },
});

export const Busy = meta.story({ args: { busy: true } });

export const Sheet = meta.story({
  render: () => <StoryState initial={START_MODE} view={contextSheet} />,
});
