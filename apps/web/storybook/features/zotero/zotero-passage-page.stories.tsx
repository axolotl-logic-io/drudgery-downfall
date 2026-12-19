import { ZoteroPassagePage } from "@/client/features/zotero/zotero-passage-page.tsx";
import type { ZoteroPassage } from "@/shared/contracts/zotero/zotero-passage.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import {
  ZOTERO_NOTE_ID,
  ZOTERO_REFERENCE_ID,
} from "@/shared/domain/zotero/zotero.ts";
import preview from "../../../.storybook/preview.tsx";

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

const meta = preview.meta({
  title: "Features/Zotero/Zotero Passage Page",
  component: ZoteroPassagePage,
  tags: ["autodocs"],
  args: {
    questId: QUEST_ID,
    quest: "Botanical Field Guide",
    back: `/grimoires/${QUEST_ID}`,
    owner: true,
  },
});

export const SyncedWithNotesAndBuried = meta.story({
  args: {
    zotero: POPULATED_ZOTERO,
  },
});

export const SyncFailed = meta.story({
  args: {
    zotero: {
      ...POPULATED_ZOTERO,
      lastSync: {
        kind: "failed",
        at: SYNCED_AT.toISOString(),
        problem: "zotero-unavailable",
        sent: 0,
        notesSent: 0,
        skipped: [],
        waiting: 2,
      },
    },
  },
});

export const EmptyCollection = meta.story({
  args: {
    zotero: {
      ...POPULATED_ZOTERO,
      pending: 0,
      references: [],
      lastSync: {
        kind: "synced",
        at: SYNCED_AT.toISOString(),
        sent: 0,
        notesSent: 0,
        skipped: [],
        waiting: 0,
      },
    },
  },
});
