import ts from "typescript";
import { describe, expect, test } from "vitest";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PASSAGE_PAGE_COPY } from "@/copy/features/passages/passage-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

const COPY_MODULES = import.meta.glob<Record<string, unknown>>(
  "/src/copy/**/*.ts",
  { eager: true },
);
const SPECS = import.meta.glob<string>(
  [
    "/test/**/*.spec.{ts,tsx}",
    "/test/**/*.browser.test.{ts,tsx}",
    "/test/support/parts/**/*.{ts,tsx}",
  ],
  { query: "?raw", import: "default", eager: true },
);

const PROPERTY_NAME = /^[$A-Z_a-z][$\w]*$/u;

const COPY_CALLS = {
  getByText: true,
  getByLabel: true,
  getByLabelText: true,
  getByPlaceholder: true,
  getByTitle: true,
  getByAltText: true,
  toHaveText: true,
  toContainText: true,
  toHaveTextContent: true,
  toMatchTextContent: true,
  toHaveAccessibleName: true,
  toHaveAccessibleDescription: true,
  toHaveTitle: true,
};

function collectCopy(
  value: unknown,
  path: string,
  names: Map<string, string[]>,
): void {
  if (typeof value === "string") {
    if (value.length > 0) {
      names.set(value, [...(names.get(value) ?? []), path]);
    }
  } else if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      let member = `${path}[${JSON.stringify(key)}]`;
      if (PROPERTY_NAME.test(key)) {
        member = `${path}.${key}`;
      }
      collectCopy(entry, member, names);
    }
  }
}

function copyNames(): Map<string, string[]> {
  const names = new Map<string, string[]>();
  for (const module of Object.values(COPY_MODULES)) {
    for (const [key, copy] of Object.entries(module)) {
      if (key.endsWith("_COPY")) {
        collectCopy(copy, key, names);
      }
    }
  }
  return names;
}

// Check literal text used as UI copy. The same word can also be a domain
// value or a user's fixture text when it is outside a lookup or assertion.
function copyArguments(call: ts.CallExpression): readonly ts.Expression[] {
  const [first, second] = call.arguments;
  const { expression } = call;
  if (ts.isIdentifier(expression) && expression.text === "named") {
    if (second !== undefined) {
      return [second];
    }
    return [];
  }
  if (!ts.isPropertyAccessExpression(expression)) {
    return [];
  }
  if (Object.hasOwn(COPY_CALLS, expression.name.text) && first !== undefined) {
    return [first];
  }
  if (
    expression.name.text !== "getByRole" ||
    second === undefined ||
    !ts.isObjectLiteralExpression(second)
  ) {
    return [];
  }
  return second.properties.flatMap((property) => {
    if (
      ts.isPropertyAssignment(property) &&
      property.name.getText() === "name"
    ) {
      return [property.initializer];
    }
    return [];
  });
}

function literals(expression: ts.Expression): readonly ts.StringLiteralLike[] {
  if (ts.isStringLiteralLike(expression)) {
    return [expression];
  }
  if (ts.isArrayLiteralExpression(expression)) {
    return expression.elements.flatMap(literals);
  }
  if (
    ts.isCallExpression(expression) &&
    ts.isIdentifier(expression.expression) &&
    expression.expression.text === "containing"
  ) {
    return expression.arguments.flatMap(literals);
  }
  return [];
}

describe("copy in browser tests", () => {
  test("test lookups and assertions reference product copy by name", () => {
    const names = copyNames();
    const diagnostics: string[] = [];
    for (const [file, source] of Object.entries(SPECS)) {
      const ast = ts.createSourceFile(
        file,
        source,
        ts.ScriptTarget.Latest,
        true,
      );
      function visit(node: ts.Node): void {
        if (ts.isCallExpression(node)) {
          for (const literal of copyArguments(node).flatMap(literals)) {
            const matches = names.get(literal.text);
            if (matches === undefined) {
              continue;
            }
            const { line } = ast.getLineAndCharacterOfPosition(
              literal.getStart(ast),
            );
            diagnostics.push(
              `${file}:${line + 1}: replace ${JSON.stringify(literal.text)} with ${matches.join(" or ")}`,
            );
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(ast);
    }

    expect(diagnostics.join("\n")).toBe("");
  });
});

// Each empty state teaches the next step: the goal, then the place and the
// control to select, named as the UI labels them. Renaming a control without
// its tutorial fails here.
const NEW_PASSAGE: string = GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage;
const PIN: string = GRIMOIRE_OVERVIEW_COPY.pinAction;
const ZOTERO_LIST: string = PASSAGES_COPY.kinds["zotero-collection"];
const TUTORIALS: readonly (readonly [string, string, readonly string[]])[] = [
  ["HOME_COPY.noPins", HOME_COPY.noPins, [PIN, HOME_COPY.all]],
  [
    "HOME_COPY.noSchedules",
    HOME_COPY.noSchedules,
    [PASSAGES_COPY.settings, SCHEDULES_COPY.add],
  ],
  [
    "HOME_COPY.noTasks(daily, true)",
    HOME_COPY.noTasks("daily", true),
    [HOME_COPY.addTask("daily")],
  ],
  [
    "HOME_COPY.noTasks(weekly, false)",
    HOME_COPY.noTasks("weekly", false),
    [
      PASSAGES_COPY.kinds.task,
      GRIMOIRES_PAGE_COPY.name,
      NEW_GRIMOIRE_COPY.open,
      NEW_PASSAGE,
    ],
  ],
  [
    "GRIMOIRES_PAGE_COPY.emptyPins",
    GRIMOIRES_PAGE_COPY.emptyPins,
    [PIN, GRIMOIRES_PAGE_COPY.all],
  ],
  [
    "GRIMOIRES_PAGE_COPY.none",
    GRIMOIRES_PAGE_COPY.none,
    [NEW_GRIMOIRE_COPY.open],
  ],
  [
    "GRIMOIRES_PAGE_COPY.noPassagesHere",
    GRIMOIRES_PAGE_COPY.noPassagesHere,
    [GRIMOIRES_PAGE_COPY.open, NEW_PASSAGE],
  ],
  [
    "GRIMOIRES_PAGE_COPY.noneShown",
    GRIMOIRES_PAGE_COPY.noneShown,
    [GRIMOIRES_PAGE_COPY.shows],
  ],
  [
    "GRIMOIRE_OVERVIEW_COPY.pinned.none",
    GRIMOIRE_OVERVIEW_COPY.pinned.none,
    [PIN, GRIMOIRE_OVERVIEW_COPY.allPassages.title],
  ],
  [
    "GRIMOIRE_OVERVIEW_COPY.allPassages.none",
    GRIMOIRE_OVERVIEW_COPY.allPassages.none,
    [NEW_PASSAGE],
  ],
  [
    "PASSAGE_PAGE_COPY.empty(task)",
    PASSAGE_PAGE_COPY.empty("task"),
    [PASSAGES_COPY.addTask, PASSAGE_PAGE_COPY.add],
  ],
  [
    "PASSAGE_PAGE_COPY.empty(tally)",
    PASSAGE_PAGE_COPY.empty("tally"),
    [PASSAGES_COPY.addTask, PASSAGE_PAGE_COPY.add],
  ],
  [
    "ESSAY_COPY.empty",
    ESSAY_COPY.empty,
    [ESSAY_COPY.paragraph, ESSAY_COPY.section],
  ],
  [
    "ESSAY_COPY.pinnedEmpty",
    ESSAY_COPY.pinnedEmpty,
    [ESSAY_COPY.paragraph, ESSAY_COPY.section],
  ],
  ["ESSAY_COPY.notes.empty", ESSAY_COPY.notes.empty, [ESSAY_COPY.notes.add]],
  [
    "ESSAY_COPY.noCitationCollections",
    ESSAY_COPY.noCitationCollections,
    [NEW_PASSAGE, ZOTERO_LIST],
  ],
  [
    "ESSAY_COPY.noReferences",
    ESSAY_COPY.noReferences,
    [ZOTERO_COPY.list.sync, ZOTERO_LIST],
  ],
  ["ZOTERO_COPY.list.empty", ZOTERO_COPY.list.empty, [ZOTERO_COPY.list.sync]],
  ["ZOTERO_COPY.list.emptyShared", ZOTERO_COPY.list.emptyShared, []],
  [
    "ZOTERO_COPY.list.pinnedEmpty",
    ZOTERO_COPY.list.pinnedEmpty,
    [ZOTERO_COPY.list.sync],
  ],
  ["ZOTERO_COPY.setup.noCollections", ZOTERO_COPY.setup.noCollections, []],
  ["SCHEDULES_COPY.none", SCHEDULES_COPY.none, [SCHEDULES_COPY.add]],
  [
    "TIMER_COPY.idle",
    TIMER_COPY.idle,
    [TIMER_COPY.openPanel, TIMER_COPY.start],
  ],
  ["FIGHTS_COPY.noMonster", FIGHTS_COPY.noMonster, [FIGHTS_COPY.choose]],
  [
    "GRIMOIRE_MEMBERS_COPY.alone",
    GRIMOIRE_MEMBERS_COPY.alone,
    [GRIMOIRE_MEMBERS_COPY.emailLabel, GRIMOIRE_MEMBERS_COPY.invite],
  ],
  [
    "QUICK_ADD_COPY.noGrimoires",
    QUICK_ADD_COPY.noGrimoires,
    [GRIMOIRES_PAGE_COPY.name, NEW_GRIMOIRE_COPY.open],
  ],
  [
    "QUICK_ADD_COPY.noPassages",
    QUICK_ADD_COPY.noPassages,
    [PASSAGES_COPY.kinds.task, NEW_PASSAGE],
  ],
];

// Each tutorial with each label it names, and the word it asks the user
// to act with.
const NAMED: readonly (readonly [string, string, string])[] = TUTORIALS.flatMap(
  ([name, text, labels]) => {
    if (labels.length === 0) {
      return [];
    }
    return [...labels, "select"].map(
      (label): readonly [string, string, string] => [name, text, label],
    );
  },
);
const GOAL_FIRST = /^To /u;
const POINTER_WORDS = /\b(?:click|tap)/iu;

describe("tutorials in empty states", () => {
  test.each(TUTORIALS)("%s puts the goal first", (_, text) => {
    expect(text).toMatch(GOAL_FIRST);
    expect(text).not.toMatch(POINTER_WORDS);
  });

  test.each(NAMED)("%s names %s", (_, text, label) => {
    expect(text).toContain(label);
  });

  test("the pin buttons start with the label the tutorials name", () => {
    expect(GRIMOIRE_OVERVIEW_COPY.pin("Notes")).toBe(`${PIN} Notes`);
  });
});
