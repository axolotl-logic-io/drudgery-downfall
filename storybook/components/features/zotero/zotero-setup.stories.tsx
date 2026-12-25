import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { LIBRARY_COLLECTIONS } from "#storybook/shared/zotero.ts";
import { t } from "#tests/shared/site-text.ts";
import { StepDialog } from "@/components/base/dialog-steps.tsx";
import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const GRIMOIRE = GRIMOIRE_ID.parse("33333333-3333-4333-8333-333333333401");

function dialogFrame(Story: ComponentType): JSX.Element {
  return (
    <StepDialog
      title={t("grimoireOverview.newPassage.titleOf", {
        kind: t("passages.kinds.zotero-collection"),
      })}
      label={t("grimoireOverview.newPassage.steps")}
      steps={[
        t("passages.fields.kind"),
        t("grimoireOverview.newPassage.details"),
      ]}
      current={1}
      closeLabel={t("grimoireOverview.newPassage.close")}
      open={true}
    >
      <Story />
    </StepDialog>
  );
}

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
