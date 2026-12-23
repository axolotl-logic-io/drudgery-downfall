import type { JSX } from "react";
import { ReferenceEntry } from "@/components/features/zotero/reference-entry.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import preview from "../../../../.storybook/preview.tsx";
import { CITATION } from "../../../fixtures/essays.ts";

const DETAILS: JSX.Element = (
  <span className="text-sm text-muted">{ZOTERO_COPY.list.openInZotero}</span>
);

// A reference's works cited entry, with what its row shows under it.
const meta = preview.meta({
  component: ReferenceEntry,
  tags: ["autodocs"],
  args: { entry: CITATION.entry },
});

export const Entry = meta.story({});

export const WithDetails = meta.story({ args: { children: DETAILS } });
