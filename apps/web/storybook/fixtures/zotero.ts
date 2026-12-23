import type { ReferenceFilters } from "@/components/features/zotero/reference-view.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  ZOTERO_NOTE_ID,
  ZOTERO_REFERENCE_ID,
} from "@/domain/features/zotero/zotero.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { CollectionNode } from "@/domain/features/zotero/zotero-setup.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

// A synced Zotero List passage with notes, a reference waiting to send,
// and a buried reference.

const NO_FILTERS: ReferenceFilters = {
  hideChecked: false,
  withNotes: false,
  uncheckedOrNotes: false,
};
const QUEST_ID = GRIMOIRE_ID.parse("33333333-3333-4333-8333-333333333301");
const PASSAGE = PASSAGE_ID.parse("33333333-3333-4333-8333-333333333302");
const SYNCED_AT = new Date("2026-12-19T14:20:00.000Z");

const POPULATED_ZOTERO: ZoteroPassage = {
  list: {
    id: PASSAGE,
    name: "Botanical Sources",
    type: "zotero-collection",
    position: 0,
    version: 2,
  },
  collectionName: "Nineteenth-Century Botany",
  checkmarkTag: "read",
  markable: true,
  checkmarksShown: true,
  syncedAt: SYNCED_AT,
  unavailable: undefined,
  lastSync: {
    kind: "synced",
    at: SYNCED_AT.toISOString(),
    sent: 2,
    notesSent: 1,
    skipped: [],
    waiting: 1,
  },
  pending: 2,
  references: [
    {
      id: ZOTERO_REFERENCE_ID.parse("33333333-3333-4333-8333-333333333311"),
      entry: [
        { text: "Allen, David Elliston. ", italic: false },
        { text: "The Naturalist in Britain: A Social History", italic: true },
        { text: ". Princeton UP, 1994.", italic: false },
      ],
      buried: false,
      href: "https://www.zotero.org/groups/example/items/ALLEN94A",
      checked: true,
      pending: undefined,
      notes: [
        {
          id: ZOTERO_NOTE_ID.parse("33333333-3333-4333-8333-333333333321"),
          text: "Chapter 4 covers parish field clubs and correspondence societies.",
          waiting: false,
          editable: true,
          author: "Maren Ashford",
        },
      ],
    },
    {
      id: ZOTERO_REFERENCE_ID.parse("33333333-3333-4333-8333-333333333312"),
      entry: [
        { text: "Shteir, Ann B. ", italic: false },
        { text: "Cultivating Women, Cultivating Science", italic: true },
        { text: ". Johns Hopkins UP, 1996.", italic: false },
      ],
      buried: false,
      href: "https://www.zotero.org/groups/example/items/SHTEIR96",
      checked: false,
      pending: true,
      notes: [
        {
          id: ZOTERO_NOTE_ID.parse("33333333-3333-4333-8333-333333333322"),
          text: "Cite pages 110-115 in the introduction.",
          waiting: true,
          editable: true,
          author: "Maren Ashford",
        },
      ],
    },
    {
      id: ZOTERO_REFERENCE_ID.parse("33333333-3333-4333-8333-333333333313"),
      entry: [
        { text: "Withering, William. ", italic: false },
        {
          text: "A Botanical Arrangement of All the Vegetables Naturally Growing in Great Britain",
          italic: true,
        },
        { text: ". 1776.", italic: false },
      ],
      buried: true,
      href: undefined,
      checked: true,
      pending: undefined,
      notes: [],
    },
  ],
};

// A connected library's collections, one with subcollections.
const COLLECTIONS: readonly CollectionNode[] = [
  {
    key: "BOTANY01",
    name: "Nineteenth-Century Botany",
    count: 14,
    children: [
      {
        key: "HERBAR02",
        name: "Herbarium Catalogs",
        count: 6,
        children: [],
      },
      {
        key: "LETTERS3",
        name: "Correspondence Networks",
        count: 8,
        children: [],
      },
    ],
  },
  {
    key: "GARDEN04",
    name: "Conservatory Flora",
    count: 9,
    children: [],
  },
];

export { COLLECTIONS, NO_FILTERS, POPULATED_ZOTERO, QUEST_ID, SYNCED_AT };
