// Decides which files count as source code and counts their code lines.
// Classification works line by line from each language's syntax so only
// substantive source lines are counted; it doesn't parse the language, so a
// marker inside a multiline string is treated like a normal marker.

type ImportStyle = "es" | "css" | "python" | "shell" | "perl" | "none";

interface Language {
  readonly lineComments: readonly string[];
  readonly blockComment?: readonly [open: string, close: string];
  readonly imports: ImportStyle;
}

// Files larger than this are generated data, not code anyone wrote.
const MAX_SOURCE_BYTES = 1_048_576;
// An import statement longer than this is a misread, so it stops matching.
const MAX_IMPORT_LINES = 200;

const C_BLOCK = ["/*", "*/"] as const;
const MARKUP_BLOCK = ["<!--", "-->"] as const;

const TYPESCRIPT: Language = {
  lineComments: ["//"],
  blockComment: C_BLOCK,
  imports: "es",
};
const JAVASCRIPT: Language = { ...TYPESCRIPT };
const SHELL: Language = {
  lineComments: ["#"],
  imports: "shell",
};
const PYTHON: Language = {
  lineComments: ["#"],
  imports: "python",
};
const PERL: Language = { lineComments: ["#"], imports: "perl" };

function hashCommented(): Language {
  return { lineComments: ["#"], imports: "none" };
}

const BY_EXTENSION: ReadonlyMap<string, Language> = new Map([
  ["ts", TYPESCRIPT],
  ["tsx", TYPESCRIPT],
  ["mts", TYPESCRIPT],
  ["cts", TYPESCRIPT],
  ["js", JAVASCRIPT],
  ["jsx", JAVASCRIPT],
  ["mjs", JAVASCRIPT],
  ["cjs", JAVASCRIPT],
  ["css", { lineComments: [], blockComment: C_BLOCK, imports: "css" }],
  ["sql", { lineComments: ["--"], blockComment: C_BLOCK, imports: "none" }],
  ["sh", SHELL],
  ["bash", SHELL],
  ["zsh", SHELL],
  ["py", PYTHON],
  ["pl", PERL],
  ["pm", PERL],
  ["html", { lineComments: [], blockComment: MARKUP_BLOCK, imports: "none" }],
  ["xml", { lineComments: [], blockComment: MARKUP_BLOCK, imports: "none" }],
  ["yml", hashCommented()],
  ["yaml", hashCommented()],
  ["toml", hashCommented()],
  ["conf", hashCommented()],
  ["json", { lineComments: [], imports: "none" }],
  ["jsonc", { lineComments: ["//"], blockComment: C_BLOCK, imports: "none" }],
  ["grit", { lineComments: ["//"], imports: "none" }],
]);

const BY_FILE_NAME: ReadonlyMap<string, Language> = new Map([
  ["Dockerfile", hashCommented()],
]);

const BY_INTERPRETER: ReadonlyMap<string, Language> = new Map([
  ["sh", SHELL],
  ["bash", SHELL],
  ["zsh", SHELL],
  ["python", PYTHON],
  ["python3", PYTHON],
  ["perl", PERL],
  ["node", JAVASCRIPT],
]);

// Generated files and vendored dependencies, which no one writes by hand.
const GENERATED_PATH =
  /(?:^|\/)(?:node_modules\/|package-lock\.json$|drizzle\/meta\/|[^/]+\.min\.[cm]?js$)/u;
const FILE_NAME = /[^/]+$/u;
const EXTENSION = /\.(?<extension>[^./]+)$/u;
const SHEBANG = /^#!\s*\S*?(?:\/env\s+)?(?<interpreter>[\w.]+)(?:\s|$)/u;
const LINE_BREAK = /\r?\n/u;
const NUL = "\u0000";

const ES_IMPORT_START = /^import(?:\s|\{|\*|["'])/u;
const ES_EXPORT_START = /^export\s+(?:type\s+)?(?:\*|\{)/u;
const ES_REQUIRE = /^(?:const|let|var)\s[^=]+=\s*require\(/u;
const ES_FROM_CLAUSE = /\bfrom\s*["']/u;
const ES_BARE_IMPORT = /^import\s*["']|=\s*require\(/u;
const CSS_IMPORT = /^@(?:import|use|forward)\b/u;
const PYTHON_IMPORT = /^(?:import|from)\s+\S/u;
// Closes a parenthesized Python import list.
const PYTHON_IMPORT_END = /\)/u;
const SHELL_IMPORT = /^(?:source|\.)\s+\S/u;
const PERL_IMPORT = /^(?:use|require)\s+\S/u;

function fileName(path: string): string {
  return FILE_NAME.exec(path)?.[0] ?? path;
}

function languageByName(path: string): Language | undefined {
  const name = fileName(path);
  const byName = BY_FILE_NAME.get(name);
  if (byName !== undefined) {
    return byName;
  }
  const { extension } = EXTENSION.exec(name)?.groups ?? {};
  if (extension === undefined) {
    return undefined;
  }
  return BY_EXTENSION.get(extension.toLowerCase());
}

function hasNoExtension(path: string): boolean {
  return !fileName(path).includes(".");
}

function languageByShebang(firstLine: string): Language | undefined {
  const { interpreter } = SHEBANG.exec(firstLine)?.groups ?? {};
  if (interpreter === undefined) {
    return undefined;
  }
  return BY_INTERPRETER.get(interpreter);
}

// Tracks multiline constructs while scanning a file so only code lines count.
class LineClassifier {
  readonly #language: Language;
  readonly #counted: boolean[] = [];
  #blockClose: string | undefined;
  #importLines = 0;
  #importCloser: RegExp | undefined;
  // Where a multiline `export { … }` began, until its `}` shows whether it
  // re-exports from another module.
  #exportStart: number | undefined;

  constructor(language: Language) {
    this.#language = language;
  }

  add(line: string): void {
    const trimmed = line.trim();
    const index = this.#counted.length;
    this.#counted.push(this.#isCode(trimmed, index));
  }

  codeLines(): number {
    return this.#counted.filter(Boolean).length;
  }

  #isCode(trimmed: string, index: number): boolean {
    if (this.#blockClose !== undefined) {
      if (trimmed.includes(this.#blockClose)) {
        this.#blockClose = undefined;
      }
      return false;
    }
    if (trimmed === "") {
      return false;
    }
    if (index === 0 && trimmed.startsWith("#!")) {
      return false;
    }
    if (this.#isComment(trimmed)) {
      return false;
    }
    return this.#isStatementCode(trimmed, index);
  }

  #isComment(trimmed: string): boolean {
    if (this.#language.lineComments.some((mark) => trimmed.startsWith(mark))) {
      return true;
    }
    const block = this.#language.blockComment;
    if (block === undefined || !trimmed.startsWith(block[0])) {
      return false;
    }
    const [open, close] = block;
    const closeAt = trimmed.indexOf(close, open.length);
    if (closeAt === -1) {
      this.#blockClose = close;
      return true;
    }
    // Code after a closed comment on the same line keeps the line counted.
    return trimmed.slice(closeAt + close.length).trim() === "";
  }

  #isStatementCode(trimmed: string, index: number): boolean {
    if (this.#importCloser !== undefined) {
      return this.#continueImport(trimmed);
    }
    if (this.#exportStart !== undefined) {
      return this.#continueExport(trimmed, index);
    }
    switch (this.#language.imports) {
      case "es":
        return this.#startEsStatement(trimmed, index);
      case "css":
        return !CSS_IMPORT.test(trimmed);
      case "python":
        return this.#startPythonStatement(trimmed);
      case "shell":
        return !SHELL_IMPORT.test(trimmed);
      case "perl":
        return !PERL_IMPORT.test(trimmed);
      case "none":
        return true;
      default:
        return true;
    }
  }

  #startEsStatement(trimmed: string, index: number): boolean {
    if (ES_REQUIRE.test(trimmed)) {
      return false;
    }
    if (ES_IMPORT_START.test(trimmed)) {
      if (!(ES_FROM_CLAUSE.test(trimmed) || ES_BARE_IMPORT.test(trimmed))) {
        this.#openImport(ES_FROM_CLAUSE);
      }
      return false;
    }
    if (ES_EXPORT_START.test(trimmed)) {
      if (ES_FROM_CLAUSE.test(trimmed)) {
        return false;
      }
      if (!trimmed.includes("}")) {
        this.#exportStart = index;
      }
    }
    return true;
  }

  #startPythonStatement(trimmed: string): boolean {
    if (!PYTHON_IMPORT.test(trimmed)) {
      return true;
    }
    if (trimmed.endsWith("(")) {
      this.#openImport(PYTHON_IMPORT_END);
    }
    return false;
  }

  #openImport(closer: RegExp): void {
    this.#importCloser = closer;
    this.#importLines = 0;
  }

  #continueImport(trimmed: string): boolean {
    this.#importLines += 1;
    if (
      this.#importCloser?.test(trimmed) === true ||
      this.#importLines >= MAX_IMPORT_LINES
    ) {
      this.#importCloser = undefined;
    }
    return false;
  }

  #continueExport(trimmed: string, index: number): boolean {
    const start = this.#exportStart;
    if (start === undefined || !trimmed.includes("}")) {
      return true;
    }
    this.#exportStart = undefined;
    if (!ES_FROM_CLAUSE.test(trimmed)) {
      return true;
    }
    for (let line = start; line < index; line += 1) {
      this.#counted[line] = false;
    }
    return false;
  }
}

// Whether a file at this path, of this many bytes, might be source code.
// Files with no extension pass, since their first line may name a shell or
// another interpreter; countFile makes the final call.
function mayCount(path: string, bytes: number): boolean {
  if (bytes > MAX_SOURCE_BYTES || GENERATED_PATH.test(path)) {
    return false;
  }
  return languageByName(path) !== undefined || hasNoExtension(path);
}

// Counts the lines of code in one file, or returns undefined when the file
// isn't source code: prose, images and other binary files, generated files,
// and files in formats this counter doesn't recognize.
function countFile(path: string, text: string): number | undefined {
  if (text.length > MAX_SOURCE_BYTES || text.includes(NUL)) {
    return undefined;
  }
  if (!mayCount(path, 0)) {
    return undefined;
  }
  const lines = text.split(LINE_BREAK);
  if (lines.at(-1) === "") {
    lines.pop();
  }
  const language = languageByName(path) ?? languageByShebang(lines[0] ?? "");
  if (language === undefined) {
    return undefined;
  }
  const classifier = new LineClassifier(language);
  for (const line of lines) {
    classifier.add(line);
  }
  return classifier.codeLines();
}

export { countFile, mayCount };
