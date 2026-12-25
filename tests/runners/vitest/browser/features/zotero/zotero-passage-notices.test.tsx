// What a Zotero List passage's page says when its references may be out of
// date: one notice, with what to do about it for the owner, and whom to ask for
// everyone else.

import type { JSX } from "react";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  reference,
  zoteroPassage,
} from "#tests/runners/vitest/shared/zotero/reference-test-kit.ts";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const FAILED_AT = "2026-11-20T10:00:00Z";
// What a notice about the collection or its last sync says.
const OUT_OF_DATE = /Zotero|sync failed/u;
const { list, problems, unavailable }: typeof ZOTERO_COPY = ZOTERO_COPY;
const NO_ACCESS_FOR_MEMBERS = `${unavailable["access-ended"]} ${list.askOwner}`;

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
    owner: problems["access-ended"],
    member: NO_ACCESS_FOR_MEMBERS,
  },
  {
    state: "the last sync failed for the same reason",
    zotero: {
      unavailable: "access-ended",
      lastSync: { kind: "failed", at: FAILED_AT, problem: "access-ended" },
    },
    owner: problems["access-ended"],
    member: NO_ACCESS_FOR_MEMBERS,
  },
  {
    state: "the last sync failed for another reason",
    zotero: {
      unavailable: "access-ended",
      lastSync: {
        kind: "failed",
        at: FAILED_AT,
        problem: "zotero-unavailable",
      },
    },
    owner: `${problems["access-ended"]} ${list.failed} ${problems["zotero-unavailable"]}`,
    member: NO_ACCESS_FOR_MEMBERS,
  },
  {
    state: "only the last sync failed",
    zotero: {
      lastSync: { kind: "failed", at: FAILED_AT, problem: "zotero-busy" },
    },
    owner: `${list.failed} ${problems["zotero-busy"]}`,
    member: `${list.failed} ${list.askOwner}`,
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
