import type { JSX } from "react";
import { ReferenceEntry } from "@/components/features/zotero/reference-entry.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import preview from "../../../../.storybook/preview.tsx";
import { CITATION } from "../../../fixtures/essays.ts";

const WAITING: JSX.Element = (
  <span className="text-sm text-muted italic">{ZOTERO_COPY.list.waiting}</span>
);

// A reference's works cited entry, keyed to its notes.
const meta = preview.meta({
  component: ReferenceEntry,
  tags: ["autodocs"],
  args: { entry: CITATION.entry },
});

export const Entry = meta.story({});

export const WithNotes = meta.story({ args: { numerals: ["i", "ii"] } });

export const WithDetails = meta.story({
  args: { numerals: ["i"], children: WAITING },
});
