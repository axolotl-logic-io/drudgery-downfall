import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";
import { COLLECTIONS } from "../../../fixtures/zotero.ts";

const QUEST_ID = GRIMOIRE_ID.parse("33333333-3333-4333-8333-333333333401");

const meta = preview.meta({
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
