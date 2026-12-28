// biome-ignore lint/nursery/noRestrictedDependencies: yargs suggests the command that a mistyped word is closest to
// biome-ignore lint/correctness/noUnresolvedImports: the types come from @types/yargs
import yargs, { type ArgumentsCamelCase, type Argv } from "yargs";
import { CommandInputError } from "./command-input-error.ts";
import { printAnswer } from "./output.ts";

function stopParsing(message: string | null, error?: Error): never {
  // yargs gives its own errors this name. Any other error is a fault.
  if (error !== undefined && error.name !== "YError") {
    throw error;
  }
  throw new CommandInputError(message ?? error?.message ?? "", {
    cause: error,
  });
}

/** Starts a parser for what was typed after a program's name. */
function programParser(program: string): Argv {
  return yargs().scriptName(program).locale("en").parserConfiguration({
    // The last of a repeated option counts.
    "duplicate-arguments-array": false,
    // Words after "--" stay apart from the command that ran.
    "populate--": true,
  });
}

/** Adds help and completion, and refuses words that the program lacks. */
function withHelp<Typed>(parser: Argv<Typed>): Argv<Typed> {
  return parser
    .completion(
      "completion",
      "Print a script that completes commands in your shell",
    )
    .help("help", "Show this help")
    .alias("help", "h")
    .version(false)
    .recommendCommands()
    .strict()
    .fail(stopParsing);
}

/** Runs what was typed, or prints the help or completions that it asks for. */
async function parseTyped<Typed>(
  parser: Argv<Typed>,
  args: readonly string[],
): Promise<ArgumentsCamelCase<Typed> | undefined> {
  let shown = "";
  const typed = await parser.parseAsync(
    [...args],
    {},
    // With this, yargs hands over help and completions instead of printing them.
    (_error, _typed, text) => {
      shown = text;
    },
  );
  if (shown === "") {
    return typed;
  }
  printAnswer(shown);
  return undefined;
}

export { parseTyped, programParser, withHelp };
