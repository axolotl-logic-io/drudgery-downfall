import type { ComponentProps, JSX } from "react";
import { fn } from "storybook/test";
import {
  CitationDetails,
  CitationSheet,
} from "@/client/features/essays/citation-sheet.tsx";
import preview from "../../../.storybook/preview.tsx";
import { keepFocus } from "../../fixtures/callbacks.ts";
import { CITATION } from "../../fixtures/essays.ts";

const close = fn();

const meta = preview.meta({
  title: "Features/Essays/Citation Details",
  component: CitationDetails,
  tags: ["autodocs"],
  args: {
    citation: CITATION,
    done: fn(),
    remove: fn(),
    replace: fn(),
  },
});

export const Default = meta.story({});

export const DefaultText = meta.story({
  args: {
    citation: { ...CITATION, text: "Shteir", ownText: null },
  },
});

export const InSheet = meta.story({
  render: (args: ComponentProps<typeof CitationDetails>): JSX.Element => (
    <CitationSheet picker={false} close={close} restoreFocus={keepFocus}>
      <CitationDetails {...args} />
    </CitationSheet>
  ),
});
