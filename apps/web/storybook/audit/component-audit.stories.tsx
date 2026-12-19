import { AUDIT } from "../../.storybook/component-tree/audit-data.ts";
import preview from "../../.storybook/preview.tsx";
import { ComponentAuditPage } from "./component-audit-page.tsx";

// The audit comes from Storybook's component audit plugin, not from args,
// so the Controls panel doesn't carry it.
const meta = preview.meta({
  title: "Audit/Components",
  parameters: { layout: "fullscreen" },
});

export const Audit = meta.story({
  render: () => <ComponentAuditPage audit={AUDIT} />,
});
