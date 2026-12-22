// What the quest page's browser tests share: the signed-in user and reads
// each test starts from, and the page in its frame. Each test file mocks what
// the page reads itself, as Vitest hoists vi.mock only in the file that calls
// it.
import { vi } from "vitest";
import { render } from "vitest-browser-react";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { PASSAGE_ID, type Passage } from "@/domain/passages/passage.ts";
import { getGrimoire } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { listGrimoirePeople } from "@/server/db/features/grimoires/membership-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import {
  LAPTOP_VIEWPORT,
  setViewport,
} from "../../../../support/stable/browser.ts";
import {
  SIGNED_IN_USER,
  signInAs,
} from "../../../auth/current-user-test-kit.ts";
import { FOX_GRIMOIRE } from "../../page-fixtures.ts";
import { inPageFrame } from "../../page-frame-test-kit.tsx";

const PASSAGE: Passage = {
  id: PASSAGE_ID.parse("a0c7c952-9f82-4640-9584-45e01b0c2513"),
  position: 0,
  name: "Bench",
  type: "task",
  version: 0,
};

// Signs in on a laptop, with FOX_GRIMOIRE holding only PASSAGE, pinned.
async function setUpGrimoirePage(): Promise<void> {
  await setViewport(LAPTOP_VIEWPORT);
  signInAs(SIGNED_IN_USER);
  vi.mocked(readPassages).mockResolvedValue([
    { ...PASSAGE, pin: { position: 0, row: null } },
  ]);
  vi.mocked(listGrimoirePeople).mockResolvedValue(undefined);
}

// Renders FOX_GRIMOIRE's page, on the section its address names.
async function openGrimoirePage(section?: string): Promise<void> {
  vi.mocked(getGrimoire).mockResolvedValue(FOX_GRIMOIRE);
  const content = await GrimoirePage({
    params: Promise.resolve({ grimoireId: FOX_GRIMOIRE.id }),
    searchParams: Promise.resolve({ section }),
  });
  await render(inPageFrame(content));
}

export { openGrimoirePage, PASSAGE, setUpGrimoirePage };
