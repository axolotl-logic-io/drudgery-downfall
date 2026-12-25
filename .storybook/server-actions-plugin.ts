import { readFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import ts from "typescript";
import type { Plugin } from "vite";
import { ROOT } from "#scripts/repository-root.mts";

const ACTIONS_DIRECTORY = join(ROOT, "src/actions");
const SERVER_DIRECTIVE = "use server";

function isActionsModule(id: string): boolean {
  const [pathname = ""] = id.split("?");
  const resolved = resolve(pathname);
  return resolved.startsWith(`${ACTIONS_DIRECTORY}${sep}`);
}

function hasUseServerDirective(sourceFile: ts.SourceFile): boolean {
  for (const statement of sourceFile.statements) {
    if (!ts.isExpressionStatement(statement)) {
      return false;
    }
    if (
      ts.isStringLiteral(statement.expression) &&
      statement.expression.text === SERVER_DIRECTIVE
    ) {
      return true;
    }
    if (!ts.isStringLiteral(statement.expression)) {
      return false;
    }
  }
  return false;
}

function hasExportModifier(node: ts.HasModifiers): boolean {
  const modifiers = ts.getModifiers(node);
  if (modifiers === undefined) {
    return false;
  }
  return modifiers.some(
    (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
  );
}

function collectExportedValueNames(
  sourceFile: ts.SourceFile,
): readonly string[] {
  const names = new Set<string>();
  for (const statement of sourceFile.statements) {
    if (
      ts.isExportDeclaration(statement) &&
      !statement.isTypeOnly &&
      statement.exportClause !== undefined &&
      ts.isNamedExports(statement.exportClause)
    ) {
      for (const element of statement.exportClause.elements) {
        if (!element.isTypeOnly) {
          names.add(element.name.text);
        }
      }
    } else if (
      ts.isFunctionDeclaration(statement) &&
      statement.name !== undefined &&
      hasExportModifier(statement)
    ) {
      names.add(statement.name.text);
    } else if (
      ts.isVariableStatement(statement) &&
      hasExportModifier(statement)
    ) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          names.add(declaration.name.text);
        }
      }
    }
  }
  return [...names];
}

function serverActionsLabel(pathname: string): string {
  return relative(ACTIONS_DIRECTORY, pathname).replaceAll(sep, "/");
}

interface ActionMocks {
  // The statement that imports mock.
  readonly mockImport: string;
  // Makes a mock function from its default implementation.
  readonly mock: string;
  // What must give a mocked action its answer, for the default's message.
  readonly caller: "story" | "test";
}

// Replaces `"use server"` modules under `src/actions/` with mock functions
// before Vite follows their server-only database imports. An action throws
// unless the story or test gives it an answer.
function mockServerActionsPlugin({
  mockImport,
  mock,
  caller,
}: ActionMocks): Plugin {
  return {
    name: "mock-server-actions",
    enforce: "pre",
    async load(id: string): Promise<string | null> {
      if (!isActionsModule(id)) {
        return null;
      }
      const [pathname = ""] = id.split("?");
      const source = await readFile(pathname, "utf8");
      const sourceFile = ts.createSourceFile(
        pathname,
        source,
        ts.ScriptTarget.Latest,
        true,
      );
      if (!hasUseServerDirective(sourceFile)) {
        return null;
      }
      const label = serverActionsLabel(pathname);
      const exports = collectExportedValueNames(sourceFile);
      const declarations = exports.map((name) => {
        const mockName = JSON.stringify(`${label}::${name}`);
        const problem = JSON.stringify(`Mock ${name} in this ${caller}`);
        return `export const ${name} = ${mock}(() => { throw new Error(${problem}); }).mockName(${mockName});`;
      });
      return [mockImport, ...declarations].join("\n");
    },
  };
}

export { mockServerActionsPlugin };
