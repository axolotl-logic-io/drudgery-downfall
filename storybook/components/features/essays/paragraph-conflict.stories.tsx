import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { CURRENT_PARAGRAPH } from "#storybook/shared/essays.ts";
import type { ParagraphConflict } from "@/domain/features/essays/paragraph.ts";
import { ParagraphConflictPanel } from "@/web/features/essays/paragraph-conflict.tsx";

const CONFLICT: ParagraphConflict = {
  kind: "conflict",
  latest: CURRENT_PARAGRAPH,
  version: 4,
  savedBy: "Rowan Hale",
  savedAt: new Date("2026-04-12T14:20:00Z"),
};

const meta = preview.meta({
  component: ParagraphConflictPanel,
  args: {
    conflict: CONFLICT,
    busy: false,
    onOverwrite: fn(),
    onAcceptSaved: fn(),
  },
});

export const NewerText = meta.story({});

export const ParagraphRemoved = meta.story({
  args: { conflict: { ...CONFLICT, latest: undefined, savedBy: null } },
});

export const Busy = meta.story({ args: { busy: true } });
