import type { ComponentProps, JSX } from "react";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { quickAdd } from "#tests/runners/vitest/browser/shared/parts/quick-add/browser.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { QuickAdd } from "@/client/features/quick-add/quick-add.tsx";
import { PageHeader, SiteLinks } from "@/client/features/site/page-header.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { QuickAddGrimoire } from "@/domain/features/quick-add/quick-add.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const PLANS_ID = PASSAGE_ID.parse("6b778253-0b8a-4c2f-9072-3768bccb3e56");
const SKETCHES_ID = PASSAGE_ID.parse("ddd24b82-23a2-4b82-80c5-886b70093227");
const STUDIO_ID = PASSAGE_ID.parse("0b1f6f0e-5d0c-4b7e-9a53-2f1f6f3f7a11");
const PASSAGES: QuickAddGrimoire["passages"] = [
  { id: PLANS_ID, name: "Plans", type: "task" },
  { id: SKETCHES_ID, name: "Sketches", type: "tally" },
];

const OTHER_GRIMOIRE: QuickAddGrimoire = {
  id: GRIMOIRE_ID.parse("22222222-2222-4222-8222-222222222222"),
  name: "Kiln",
  passages: PASSAGES,
  sharing: { kind: "private" },
};

type QuickAddInputs = ComponentProps<typeof QuickAdd>;
type QuickAddOffer = Awaited<ReturnType<QuickAddInputs["loadAction"]>>;
type QuickAddResult = Awaited<ReturnType<QuickAddInputs["saveAction"]>>;

const UNDOABLE = {
  kind: "saved",
  historyRequest: {
    grimoireId: FOX_GRIMOIRE.id,
    passageId: PLANS_ID,
    change: { kind: "undo", version: 3 },
  },
} as const;

const OFFERED: readonly QuickAddGrimoire[] = [
  OTHER_GRIMOIRE,
  {
    id: FOX_GRIMOIRE.id,
    name: FOX_GRIMOIRE.name,
    sharing: FOX_GRIMOIRE.sharing,
    passages: PASSAGES,
  },
];

function quickAddHeader({
  loadAction = async (): Promise<QuickAddOffer> => ({
    kind: "saved",
    grimoires: OFFERED,
  }),
  saveAction = (): never => {
    throw new Error("Give this test a saveAction");
  },
}: Partial<QuickAddInputs>): JSX.Element {
  const add = <QuickAdd loadAction={loadAction} saveAction={saveAction} />;
  return (
    <PageHeader
      panel={<SitePanel links={<SiteLinks signedIn={true} quickAdd={add} />} />}
    />
  );
}

async function openQuickAdd(
  inputs: Partial<QuickAddInputs> = {},
): Promise<void> {
  await renderInSite(quickAddHeader(inputs));
  await quickAdd.open();
}

export type { QuickAddInputs, QuickAddResult };
export {
  OTHER_GRIMOIRE,
  openQuickAdd,
  PLANS_ID,
  SKETCHES_ID,
  STUDIO_ID,
  UNDOABLE,
};
