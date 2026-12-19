// Decides which files count as source code and sorts each line of one into
// code, import, comment or blank. Classification works line by line from
// each language's comment and import syntax; it doesn't parse the language,
// so a comment marker inside a multiline string counts as a comment.

const LINE_KINDS = ["code", "import", "comment", "blank"] as const;

type LineKind = (typeof LINE_KINDS)[number];

type LineCounts = Readonly<Record<LineKind, number>>;

interface FileCount {
  readonly language: string;
  readonly counts: LineCounts;
}

type ImportStyle = "es" | "css" | "python" | "shell" | "perl" | "none";

interface Language {
  readonly name: string;
  readonly lineComments: readonly string[];
  readonly blockComment?: readonly [open: string, close: string];
  readonly imports: ImportStyle;
}

// Files larger than this are generated data, not code anyone wrote.
const MAX_SOURCE_BYTES = 1_048_576;
// An import statement longer than this is a misread, so it stops counting.
const MAX_IMPORT_LINES = 200;

const C_BLOCK = ["/*", "*/"] as const;
const MARKUP_BLOCK = ["<!--", "-->"] as const;

const TYPESCRIPT: Language = {
  name: "TypeScript",
  lineComments: ["//"],
  blockComment: C_BLOCK,
  imports: "es",
};
const JAVASCRIPT: Language = { ...TYPESCRIPT, name: "JavaScript" };
const SHELL: Language = {
  name: "Shell",
  lineComments: ["#"],
  imports: "shell",
};
const PYTHON: Language = {
  name: "Python",
  lineComments: ["#"],
  imports: "python",
};
const PERL: Language = { name: "Perl", lineComments: ["#"], imports: "perl" };

function hashCommented(name: string): Language {
  return { name, lineComments: ["#"], imports: "none" };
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
  [
    "css",
    { name: "CSS", lineComments: [], blockComment: C_BLOCK, imports: "css" },
  ],
  [
    "sql",
    {
      name: "SQL",
      lineComments: ["--"],
      blockComment: C_BLOCK,
      imports: "none",
    },
  ],
  ["sh", SHELL],
  ["bash", SHELL],
  ["zsh", SHELL],
  ["py", PYTHON],
  ["pl", PERL],
  ["pm", PERL],
  [
    "html",
    {
      name: "HTML",
      lineComments: [],
      blockComment: MARKUP_BLOCK,
      imports: "none",
    },
  ],
  [
    "xml",
    {
      name: "XML",
      lineComments: [],
      blockComment: MARKUP_BLOCK,
      imports: "none",
    },
  ],
  ["yml", hashCommented("YAML")],
  ["yaml", hashCommented("YAML")],
  ["toml", hashCommented("TOML")],
  ["conf", hashCommented("Config")],
  ["json", { name: "JSON", lineComments: [], imports: "none" }],
  [
    "jsonc",
    {
      name: "JSON",
      lineComments: ["//"],
      blockComment: C_BLOCK,
      imports: "none",
    },
  ],
  ["grit", { name: "GritQL", lineComments: ["//"], imports: "none" }],
]);

const BY_FILE_NAME: ReadonlyMap<string, Language> = new Map([
  ["Dockerfile", hashCommented("Dockerfile")],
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

function emptyCounts(): Record<LineKind, number> {
  return { code: 0, import: 0, comment: 0, blank: 0 };
}

// A line is an import when its language's import rule matched it.
function kindIf(isImport: boolean): "import" | "code" {
  if (isImport) {
    return "import";
  }
  return "code";
}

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

// Tracks statements and comments that span lines while a file is read.
class LineClassifier {
  readonly #language: Language;
  readonly #kinds: LineKind[] = [];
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
    const index = this.#kinds.length;
    this.#kinds.push(this.#classify(trimmed, index));
  }

  counts(): LineCounts {
    const counts = emptyCounts();
    for (const kind of this.#kinds) {
      counts[kind] += 1;
    }
    return counts;
  }

  #classify(trimmed: string, index: number): LineKind {
    if (this.#blockClose !== undefined) {
      if (trimmed.includes(this.#blockClose)) {
        this.#blockClose = undefined;
      }
      return "comment";
    }
    if (trimmed === "") {
      return "blank";
    }
    if (index === 0 && trimmed.startsWith("#!")) {
      return "comment";
    }
    if (this.#isComment(trimmed)) {
      return "comment";
    }
    return this.#classifyStatement(trimmed, index);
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
    // Code after a closed comment on the same line makes it a code line.
    return trimmed.slice(closeAt + close.length).trim() === "";
  }

  #classifyStatement(trimmed: string, index: number): LineKind {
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
        return kindIf(CSS_IMPORT.test(trimmed));
      case "python":
        return this.#startPythonStatement(trimmed);
      case "shell":
        return kindIf(SHELL_IMPORT.test(trimmed));
      case "perl":
        return kindIf(PERL_IMPORT.test(trimmed));
      case "none":
        return "code";
      default:
        return "code";
    }
  }

  #startEsStatement(trimmed: string, index: number): LineKind {
    if (ES_REQUIRE.test(trimmed)) {
      return "import";
    }
    if (ES_IMPORT_START.test(trimmed)) {
      if (!(ES_FROM_CLAUSE.test(trimmed) || ES_BARE_IMPORT.test(trimmed))) {
        this.#openImport(ES_FROM_CLAUSE);
      }
      return "import";
    }
    if (ES_EXPORT_START.test(trimmed)) {
      if (ES_FROM_CLAUSE.test(trimmed)) {
        return "import";
      }
      if (!trimmed.includes("}")) {
        this.#exportStart = index;
      }
    }
    return "code";
  }

  #startPythonStatement(trimmed: string): LineKind {
    if (!PYTHON_IMPORT.test(trimmed)) {
      return "code";
    }
    if (trimmed.endsWith("(")) {
      this.#openImport(PYTHON_IMPORT_END);
    }
    return "import";
  }

  #openImport(closer: RegExp): void {
    this.#importCloser = closer;
    this.#importLines = 0;
  }

  #continueImport(trimmed: string): LineKind {
    this.#importLines += 1;
    if (
      this.#importCloser?.test(trimmed) === true ||
      this.#importLines >= MAX_IMPORT_LINES
    ) {
      this.#importCloser = undefined;
    }
    return "import";
  }

  #continueExport(trimmed: string, index: number): LineKind {
    const start = this.#exportStart;
    if (start === undefined || !trimmed.includes("}")) {
      return "code";
    }
    this.#exportStart = undefined;
    if (!ES_FROM_CLAUSE.test(trimmed)) {
      return "code";
    }
    for (let line = start; line < index; line += 1) {
      if (this.#kinds[line] === "code") {
        this.#kinds[line] = "import";
      }
    }
    return "import";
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

// Counts the lines of one file by kind, or returns undefined when the file
// isn't source code: prose, images and other binary files, generated files,
// and files in languages this report doesn't know.
function countFile(path: string, text: string): FileCount | undefined {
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
  return { language: language.name, counts: classifier.counts() };
}

// Adds counts, as for the lines of many files together.
function addCounts(...all: readonly LineCounts[]): LineCounts {
  const sum = emptyCounts();
  for (const counts of all) {
    for (const kind of LINE_KINDS) {
      sum[kind] += counts[kind];
    }
  }
  return sum;
}

function totalLines(counts: LineCounts): number {
  return counts.code + counts.import + counts.comment + counts.blank;
}

export type { FileCount, LineCounts, LineKind };
export { addCounts, countFile, LINE_KINDS, mayCount, totalLines };
