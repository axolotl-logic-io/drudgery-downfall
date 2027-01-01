import { describe, expect, test } from "vitest";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import type { ExportCitation } from "@/domain/features/essays/essay-export.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import type { WorksCitedEntry } from "@/domain/features/essays/works-cited.ts";
import { flattenEssay } from "@/server/features/essays/essay-export.ts";
import { citationMarker } from "@/shared/features/essays/citation-marker.ts";
import { paragraphText } from "@/shared/features/essays/paragraph.ts";
import {
  exportBlocks,
  exportFilename,
  exportMarkdown,
  exportPlain,
} from "@/web/features/essays/export-formats.ts";

function section(name: string, parentId: OutlineNode["parentId"]): OutlineNode {
  return {
    id: sampleNodeId(),
    kind: "section",
    name,
    parentId,
  };
}

function paragraph(content: string, parentId: OutlineNode["parentId"] = null): OutlineNode {
  return {
    id: sampleNodeId(),
    kind: "paragraph",
    content,
    parentId,
  };
}

function plain(text: string): WorksCitedEntry[number] {
  return { text, italic: false };
}

function italic(text: string): WorksCitedEntry[number] {
  return { text, italic: true };
}

function citation(label: string, entry: WorksCitedEntry = [plain(label)]): ExportCitation {
  return {
    id: crypto.randomUUID(),
    text: label,
    entry,
    workKey: label,
  };
}

describe("essay export", () => {
  test("flattens by sibling order, keeping ancestors of written paragraphs and reporting empty sections in outline order", () => {
    const empty = section("Counterarguments", null);
    const outer = section("Floods", null);
    const inner = section("Accounts", outer.id);
    const removedChild = section("Unreachable", sampleNodeId());
    const before = paragraph("Opening");
    const inside = paragraph("Body", inner.id);
    const after = paragraph("Closing");
    const essay = flattenEssay(
      "River towns",
      [
        inside,
        before,
        empty,
        outer,
        inner,
        section("Levees", empty.id),
        removedChild,
        paragraph("Removed prose", removedChild.id),
        after,
      ],
      new Map(),
    );

    expect(essay.omitted).toStrictEqual(["Counterarguments", "Levees"]);
    expect(exportPlain(exportBlocks(t, essay, false))).toBe(
      "River towns\n\nOpening\n\nBody\n\nClosing",
    );
    expect(exportMarkdown(exportBlocks(t, essay, true))).toBe(
      "# River towns\n\nOpening\n\n## Floods\n\n### Accounts\n\nBody\n\nClosing\n",
    );
    expect(exportPlain(exportBlocks(t, essay, true))).toBe(
      "River towns\n\nOpening\n\nFloods\n\n  Accounts\n\nBody\n\nClosing",
    );
  });

  test.for([
    ["It rose.  @ \t\n @", "It rose (Barry 112; Lee)."],
    ['It rose."  @', 'It rose" (Barry 112).'],
    ["“It ‘rose.’” @ It fell.” @", "“It ‘rose’” (Barry 112). It fell” (Lee)."],
    ['It rose?" @', 'It rose?" (Barry 112).'],
    ["« It rose!» @ @", "« It rose!» (Barry 112; Lee)."],
    ['It rose..." @', 'It rose..." (Barry 112).'],
    ['It rose?" @.', 'It rose?" (Barry 112).'],
    ['It rose?" @ and "fell." @, then', 'It rose?" (Barry 112) and "fell" (Lee), then'],
    ["(It rose.) @", "(It rose (Barry 112).)"],
    ["[It rose?!’] @", "[It rose (Barry 112)?!’]"],
    ["It rose!@ And rose? @", "It rose (Barry 112)! And rose (Lee)?"],
    ["It rose, @ and crested @.", "It rose, (Barry 112) and crested (Lee)."],
    ["It rose @ again.", "It rose (Barry 112) again."],
    ["@ It rose.", "(Barry 112) It rose."],
  ] as const)("places citation groups within prose %s", ([source, expected]) => {
    const barry = { ...citation("Barry"), text: "Barry 112" };
    const lee = citation("Lee");
    const node = paragraph(
      source.replace("@", citationMarker(barry.id)).replace("@", citationMarker(lee.id)),
    );
    const essay = flattenEssay("River towns", [node], new Map([[node.id, [lee, barry]]]));

    expect(essay.body).toMatchObject([{ text: expected }]);
  });

  test("shows nothing for a marker without a citation, as the page does", () => {
    const text = `It rose${citationMarker(crypto.randomUUID())}.`;
    const essay = flattenEssay("River towns", [paragraph(text)], new Map());

    expect(essay.body).toMatchObject([{ text: "It rose." }]);
    expect(paragraphText({ text, citations: [] })).toBe("It rose.");
  });

  test("lists only cited works in Works Cited order and preserves italic runs and saved copies", () => {
    const lee = {
      ...citation("Lee", [plain("Lee, Ana. "), italic("Delta Voices"), plain(", 2004.")]),
      workKey: "library:lee",
    };
    const otherLee = {
      ...citation("Lee"),
      entry: lee.entry,
      workKey: lee.workKey,
    };
    const barry = citation("Barry", [
      plain("Barry, John M. "),
      italic("Rising Tide"),
      plain(", 1997."),
    ]);
    const anonymous = citation("Floods", [plain("“The Floods.”")]);
    const unused = citation("Daniel", [plain("Daniel, Pete.")]);
    const text = [lee, barry, otherLee, anonymous].map(({ id }) => citationMarker(id)).join(" ");
    const node = paragraph(`Accounts. ${text}`);
    const essay = flattenEssay(
      "River towns",
      [node],
      new Map([[node.id, [unused, lee, barry, otherLee, anonymous]]]),
    );

    expect(exportMarkdown(exportBlocks(t, essay, false))).toContain(
      `## ${t("essay.worksCited")}\n\nBarry, John M. *Rising Tide*, 1997.\n\n“The Floods.”\n\nLee, Ana. *Delta Voices*, 2004.\n`,
    );
  });

  test("escapes literal Markdown in prose and uses safe title-based filenames", () => {
    const essay = flattenEssay(
      "River / towns?",
      [paragraph("1. *Literal* [words]\n---\nMore &amp; more")],
      new Map(),
    );

    expect(exportMarkdown(exportBlocks(t, essay, false))).toBe(
      "# River / towns?\n\n1\\. \\*Literal\\* \\[words\\]  \n\\---  \nMore \\&amp; more\n",
    );
    expect(exportFilename(essay.title, "md")).toBe("river-towns.md");
    expect(exportFilename("CON", "docx")).toBe("essay.docx");
  });
});
