import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  CURRENT_PARAGRAPH,
  INTRO_PARAGRAPH,
  NEXT_PARAGRAPH,
} from "#storybook/shared/essays.ts";
import { t } from "#tests/shared/site-text.ts";
import { ContextParagraph } from "@/components/features/essays/paragraph-context.tsx";

const meta = preview.meta({
  component: ContextParagraph,
  args: {
    paragraph: NEXT_PARAGRAPH,
    position: t("essay.contextModes.after"),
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
    position: t("essay.contextModes.before"),
  },
});

export const Busy = meta.story({ args: { busy: true } });
