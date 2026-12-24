import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  addSection,
  savedParagraph,
  testEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import {
  readEssayExport,
  readParagraphEditor,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { entryFromBib } from "@/server/features/zotero/api/works-cited.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";

describe("essay export", () => {
  test("a member reads the essay's text, its works cited and the names of its empty sections, and a stranger reads nothing", async () => {
    expect.hasAssertions();

    const { owner, member, grimoire } = await sharedGrimoire();
    const stranger = await testUser();
    const address = await testEssay(owner.id, grimoire.id, "Rivers Remembered");
    const section = await addSection(owner.id, address, "Floods");
    await addSection(owner.id, address, "Counterarguments");

    const { id, version } = savedParagraph(
      await saveParagraph(owner.id, address, {
        text: "The river rose.",
        inside: section,
      }),
    );

    const citation = crypto.randomUUID();
    const worksCited = entryFromBib("Barry, John M. <i>Rising Tide</i>, 1997.");
    await getDb().insert(essayCitations).values({
      id: citation,
      nodeId: id,
      defaultText: "Barry",
      ownText: "Barry 112",
      worksCited,
      workKey: "library:barry",
    });

    function read(): ReturnType<typeof readEssayExport> {
      return readEssayExport(member.id, address);
    }
    const text = `The river rose. ${citationMarker(citation)}`;

    await expect(
      doesWriteExpireRead(read, async () => {
        expect(
          (await saveParagraph(owner.id, address, { id, version, text })).kind,
        ).toBe("saved");
      }),
    ).resolves.toBe(true);

    const before = await readParagraphEditor(owner.id, address, { id });

    await expect(read()).resolves.toStrictEqual({
      title: "Rivers Remembered",
      omitted: ["Counterarguments"],
      body: [
        { id: section, kind: "section", depth: 1, text: "Floods" },
        { id, kind: "paragraph", text: "The river rose (Barry 112)." },
      ],
      worksCited: [{ key: "library:barry", entry: worksCited }],
    });
    await expect(
      readEssayExport(stranger.id, address),
    ).resolves.toBeUndefined();
    await expect(
      readParagraphEditor(owner.id, address, { id }),
    ).resolves.toStrictEqual(before);
    await expect(
      getDb()
        .select()
        .from(essayCitations)
        .where(eq(essayCitations.id, citation)),
    ).resolves.toMatchObject([
      { referenceId: null, ownText: "Barry 112", defaultText: "Barry" },
    ]);
  });
});
