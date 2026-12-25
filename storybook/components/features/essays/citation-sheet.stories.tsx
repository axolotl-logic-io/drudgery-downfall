import { createRef, type JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { shouldReturnFocus } from "#storybook/shared/callbacks.ts";
import { CITATION } from "#storybook/shared/essays.ts";
import {
  CitationDetails,
  CitationPicker,
  CitationSheet,
} from "@/components/features/essays/citation-sheet.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type {
  Citation,
  CitationCollection,
} from "@/domain/features/essays/citation.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { ZOTERO_REFERENCE_ID } from "@/domain/features/zotero/zotero.ts";

const PASSAGE_ONE = PASSAGE_ID.parse("22222222-2222-4222-8222-222222222601");
const PASSAGE_TWO = PASSAGE_ID.parse("22222222-2222-4222-8222-222222222602");

const PLAIN_CITATION: Citation = {
  ...CITATION,
  text: "Shteir",
  ownText: null,
};

const close = fn();
const done = fn();
const remove = fn();
const replace = fn();

const COLLECTIONS: readonly CitationCollection[] = [
  {
    id: PASSAGE_ONE,
    name: "Primary Sources",
    references: [
      {
        id: ZOTERO_REFERENCE_ID.parse("22222222-2222-4222-8222-222222222611"),
        work: "work-shteir",
        entry: [
          { text: "Shteir, Ann B. ", italic: false },
          { text: "Cultivating Women, Cultivating Science", italic: true },
          { text: ". Johns Hopkins UP, 1996.", italic: false },
        ],
        defaultText: "Shteir",
        href: "https://www.zotero.org/groups/example/items/ABC12345",
        buried: false,
      },
      {
        id: ZOTERO_REFERENCE_ID.parse("22222222-2222-4222-8222-222222222612"),
        work: "work-allen",
        entry: [
          { text: "Allen, David Elliston. ", italic: false },
          { text: "The Naturalist in Britain", italic: true },
          { text: ". Princeton UP, 1994.", italic: false },
        ],
        defaultText: "Allen",
        href: null,
        buried: false,
      },
      {
        id: ZOTERO_REFERENCE_ID.parse("22222222-2222-4222-8222-222222222613"),
        work: "work-buried",
        entry: [
          { text: "Withering, William. ", italic: false },
          {
            text: "A Botanical Arrangement of All the Vegetables Naturally Growing in Great Britain",
            italic: true,
          },
          { text: ". 1776.", italic: false },
        ],
        defaultText: "Withering",
        href: null,
        buried: true,
      },
    ],
  },
  {
    id: PASSAGE_TWO,
    name: "Archival Catalogs",
    references: [
      {
        id: ZOTERO_REFERENCE_ID.parse("22222222-2222-4222-8222-222222222614"),
        work: "work-unsynced",
        entry: [
          { text: "Kew Gardens. ", italic: false },
          { text: "Herbarium Specimen Register", italic: true },
          { text: ". 1882.", italic: false },
        ],
        defaultText: null,
        href: null,
        buried: false,
      },
    ],
  },
];

// The details close their sheet, so they only show inside one.
function detailsSheet(citation: Citation): JSX.Element {
  const fieldRef = createRef<HTMLInputElement>();
  return (
    <CitationSheet
      title={COPY.citation}
      fieldRef={fieldRef}
      onClose={close}
      finalFocus={shouldReturnFocus}
    >
      <CitationDetails
        fieldRef={fieldRef}
        citation={citation}
        onSave={done}
        onRemove={remove}
        onReplace={replace}
      />
    </CitationSheet>
  );
}

const meta = preview.meta({
  component: CitationPicker,
  args: {
    onChoose: fn(),
  },
});

export const WithCollections = meta.story({
  args: {
    collections: COLLECTIONS,
  },
});

export const NoCollections = meta.story({
  args: {
    collections: [],
  },
});

export const DetailsOwnText = meta.story({
  render: () => detailsSheet(CITATION),
});

export const DetailsDefaultText = meta.story({
  render: () => detailsSheet(PLAIN_CITATION),
});

export const DetailsNoLongerInZotero = meta.story({
  render: () => detailsSheet({ ...CITATION, referenceId: null }),
});
