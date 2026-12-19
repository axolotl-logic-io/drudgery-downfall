import { ZoteroSetupPanel } from "@/client/features/zotero/zotero-setup.tsx";
import type { CollectionNode } from "@/shared/contracts/zotero/zotero-setup.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import preview from "../../../../.storybook/preview.tsx";

const QUEST_ID = GRIMOIRE_ID.parse("33333333-3333-4333-8333-333333333401");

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

const meta = preview.meta({
  title: "Features/Zotero/Zotero Setup",
  component: ZoteroSetupPanel,
  tags: ["autodocs"],
  args: {
    questId: QUEST_ID,
    outcome: undefined,
    shared: false,
  },
});

export const Disconnected = meta.story({
  args: {
    setup: { kind: "not-connected" },
  },
});

export const ConnectedWithCollections = meta.story({
  args: {
    outcome: "connected",
    shared: true,
    setup: {
      kind: "connected",
      connection: { username: "maren.ashford", writeAccess: true },
      collections: COLLECTIONS,
    },
  },
});

export const ConnectedReadOnly = meta.story({
  args: {
    setup: {
      kind: "connected",
      connection: { username: "maren.ashford", writeAccess: false },
      collections: COLLECTIONS,
    },
  },
});

export const NoCollections = meta.story({
  args: {
    setup: {
      kind: "connected",
      connection: { username: "maren.ashford", writeAccess: true },
      collections: [],
    },
  },
});
