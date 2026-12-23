import ts from "typescript";
import { describe, expect, test } from "vitest";
import { SITE_COPY } from "@/copy/shared/site.ts";

// The files that hold interface and email text.
const COPY_SOURCES = import.meta.glob<string>(
  ["/src/copy/**/*.ts", "/src/util/shared/app-error.ts"],
  { query: "?raw", import: "default", eager: true },
);

// The text of a string, or of the fixed parts of a template, but not of an
// import's path or a type.
function textOf(node: ts.Node): string | undefined {
  if (
    ts.isImportDeclaration(node.parent) ||
    ts.isExportDeclaration(node.parent) ||
    ts.isLiteralTypeNode(node.parent)
  ) {
    return undefined;
  }
  if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
    return node.text;
  }
  return undefined;
}

const STRAIGHT_QUOTE = /['"]/u;

describe("quotation marks and apostrophes in copy", () => {
  // The site's name alone keeps its straight apostrophe.
  test("are curly, but in the site's name", () => {
    const straight: string[] = [];
    for (const [file, source] of Object.entries(COPY_SOURCES)) {
      const ast = ts.createSourceFile(
        file,
        source,
        ts.ScriptTarget.Latest,
        true,
      );
      function visit(node: ts.Node): void {
        const text = textOf(node)?.replaceAll(SITE_COPY.name, "");
        if (text !== undefined && STRAIGHT_QUOTE.test(text)) {
          const { line } = ast.getLineAndCharacterOfPosition(
            node.getStart(ast),
          );
          straight.push(`${file}:${line + 1}: ${text}`);
        }
        ts.forEachChild(node, visit);
      }
      ts.forEachChild(ast, visit);
    }

    expect(straight.join("\n")).toBe("");
  });
});
