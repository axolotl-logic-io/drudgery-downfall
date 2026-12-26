import type { JSX } from "react";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  reference,
  zoteroPassage,
} from "#tests/runners/vitest/shared/zotero/reference-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { containing } from "#tests/shared/stable/named.ts";
import { ZoteroPassagePage } from "@/client/features/zotero/zotero-passage-page.tsx";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const OUT_OF_DATE = new RegExp(
  [
    t("zotero.unavailable.access-ended"),
    t("zotero.problems.access-ended"),
    t("zotero.problems.zotero-unavailable"),
    t("zotero.problems.zotero-busy"),
    t("zotero.list.failed"),
    t("zotero.list.askOwner"),
  ]
    .map((text) => containing(text).source)
    .join("|"),
  "u",
);

const NO_ACCESS_FOR_MEMBERS = `${t("zotero.unavailable.access-ended")} ${t("zotero.list.askOwner")}`;

function passagePage(
  more: Partial<ZoteroPassage>,
  isOwner: boolean,
): JSX.Element {
  return (
    <ZoteroPassagePage
      grimoireId={GRIMOIRE_ID}
      zotero={zoteroPassage({
        references: [reference("Austen, Jane", "Emma")],
        ...more,
      })}
      owner={isOwner}
    />
  );
}

test.for([
  {
    state: "the collection can't be reached",
    zotero: { unavailable: "access-ended" },
    owner: t("zotero.problems.access-ended"),
    member: NO_ACCESS_FOR_MEMBERS,
  },
  {
    state: "the last sync failed for the same reason",
    zotero: {
      unavailable: "access-ended",
      lastSyncProblem: "access-ended",
    },
    owner: t("zotero.problems.access-ended"),
    member: NO_ACCESS_FOR_MEMBERS,
  },
  {
    state: "the last sync failed for another reason",
    zotero: {
      unavailable: "access-ended",
      lastSyncProblem: "zotero-unavailable",
    },
    owner: `${t("zotero.problems.access-ended")} ${t("zotero.list.failed")} ${t("zotero.problems.zotero-unavailable")}`,
    member: NO_ACCESS_FOR_MEMBERS,
  },
  {
    state: "only the last sync failed",
    zotero: {
      lastSyncProblem: "zotero-busy",
    },
    owner: `${t("zotero.list.failed")} ${t("zotero.problems.zotero-busy")}`,
    member: `${t("zotero.list.failed")} ${t("zotero.list.askOwner")}`,
  },
] as const)(
  "each reader sees one notice when $state",
  async ({ zotero, owner, member }) => {
    const notices = page
      .getByRole("paragraph")
      .filter({ hasText: OUT_OF_DATE });
    const view = await render(passagePage(zotero, true));

    await expect.element(notices).toHaveLength(1);
    await expect.element(notices).toMatchTextContent(owner);

    await view.rerender(passagePage(zotero, false));

    await expect.element(notices).toHaveLength(1);
    await expect.element(notices).toMatchTextContent(member);
  },
);
