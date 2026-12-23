import { fn } from "storybook/test";
import { ParagraphConflictPanel } from "@/components/features/essays/paragraph-conflict.tsx";
import type { ParagraphConflict } from "@/domain/features/essays/paragraph.ts";
import preview from "../../../../.storybook/preview.tsx";
import { CURRENT_PARAGRAPH } from "../../../fixtures/essays.ts";

const CONFLICT: ParagraphConflict = {
  kind: "conflict",
  latest: CURRENT_PARAGRAPH,
  version: 4,
  savedBy: "Rowan Hale",
  savedAt: new Date("2026-04-12T14:20:00Z"),
};

// What the paragraph editor shows when someone else saved the paragraph
// first: their text, and the choice between the two.
const meta = preview.meta({
  component: ParagraphConflictPanel,
  tags: ["autodocs"],
  args: {
    conflict: CONFLICT,
    busy: false,
    overwrite: fn(),
    acceptSaved: fn(),
  },
});

export const NewerText = meta.story({});

export const ParagraphRemoved = meta.story({
  args: { conflict: { ...CONFLICT, latest: undefined, savedBy: null } },
});

export const Busy = meta.story({ args: { busy: true } });
