import { SOURCES } from "#storybook/shared/passages.ts";
import { ZOTERO_REFERENCE_ID } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { ZoteroSetup } from "@/domain/features/zotero/zotero-setup.ts";

const SYNCED_AT = new Date("2026-12-19T14:20:00.000Z");

const ZOTERO_LIST: ZoteroPassage = {
  passage: { id: SOURCES.id, name: SOURCES.name ?? "", type: SOURCES.type },
  collectionName: "Nineteenth-Century Botany",
  checkable: true,
  workDays: [2, 6],
  syncedAt: SYNCED_AT,
  unavailable: null,
  lastSyncProblem: null,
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
      href: null,
      checked: true,
    },
  ],
};

const SETUP: ZoteroSetup = {
  kind: "connected",
  connection: { username: "marlow" },
  collections: [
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
  ],
};

export { SETUP, ZOTERO_LIST };
