import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { LIBRARY_COLLECTIONS } from "#storybook/shared/zotero.ts";
import { StepDialog } from "@/components/base/dialog-steps.tsx";
import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const GRIMOIRE = GRIMOIRE_ID.parse("33333333-3333-4333-8333-333333333401");

const COPY: typeof GRIMOIRE_OVERVIEW_COPY.newPassage =
  GRIMOIRE_OVERVIEW_COPY.newPassage;

function dialogFrame(Story: ComponentType): JSX.Element {
  return (
    <StepDialog
      title={COPY.titleOf("zotero-collection")}
      label={COPY.steps}
      steps={[COPY.kind, COPY.details]}
      current={1}
      closeLabel={COPY.close}
      open={true}
    >
      <Story />
    </StepDialog>
  );
}

// Zotero setup, as the New passage dialog shows it.
const meta = preview.meta({
  component: ZoteroSetupPanel,
  args: {
    grimoireId: GRIMOIRE,
    outcome: undefined,
    shared: false,
  },
  decorators: [dialogFrame],
});

export const Disconnected = meta.story({
  args: {
    setup: { kind: "not-connected" },
  },
});

export const NoLibraryAccess = meta.story({
  args: {
    outcome: "no-library",
    setup: { kind: "not-connected" },
  },
});

export const EarlierKeyKept = meta.story({
  args: {
    outcome: "earlier-key-kept",
    setup: {
      kind: "connected",
      connection: { username: "maren.ashford" },
      collections: LIBRARY_COLLECTIONS,
    },
  },
});

export const ConnectedWithCollections = meta.story({
  args: {
    outcome: "connected",
    shared: true,
    setup: {
      kind: "connected",
      connection: { username: "maren.ashford" },
      collections: LIBRARY_COLLECTIONS,
    },
  },
});

export const NoCollections = meta.story({
  args: {
    setup: {
      kind: "connected",
      connection: { username: "maren.ashford" },
      collections: [],
    },
  },
});
