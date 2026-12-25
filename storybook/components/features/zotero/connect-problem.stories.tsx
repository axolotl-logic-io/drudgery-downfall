import preview from "#.storybook/preview.tsx";
import { ConnectProblem } from "@/components/features/zotero/connect-problem.tsx";

const meta = preview.meta({ component: ConnectProblem });

export const NoLibrary = meta.story({ args: { outcome: "no-library" } });

export const EarlierKeyKept = meta.story({
  args: { outcome: "earlier-key-kept" },
});
