import { parseArgs } from "node:util";
import type { Command, CommandInput } from "./command.ts";
import { HELP_OPTION, JSON_OPTION } from "./command-help.ts";
import { CommandInputError } from "./command-input-error.ts";

type CommandLine =
  | { readonly kind: "help"; readonly command?: Command | undefined }
  | {
      readonly kind: "run";
      readonly command: Command;
      readonly input: CommandInput;
      readonly isJson: boolean;
    };

const HELP_WORDS: ReadonlySet<string> = new Set(["-h", "--help"]);

function isTyped(args: readonly string[], { name }: Command): boolean {
  return name.split(" ").every((word, index) => args[index] === word);
}

function parsed(
  { options = [] }: Command,
  args: readonly string[],
): ReturnType<typeof parseArgs> {
  const known = [...options, JSON_OPTION, HELP_OPTION];
  try {
    return parseArgs({
      args: [...args],
      allowPositionals: true,
      options: Object.fromEntries(
        known.map(({ name, value }) => [
          name,
          { type: value === undefined ? "boolean" : "string" } as const,
        ]),
      ),
    });
  } catch (error) {
    // Node says which option is wrong.
    throw new CommandInputError(
      error instanceof Error ? error.message : String(error),
      { cause: error },
    );
  }
}

function commandInput(
  { argument }: Command,
  { positionals, values }: ReturnType<typeof parseArgs>,
): CommandInput {
  const expected = argument === undefined ? 0 : 1;
  if (positionals.length < expected) {
    throw new CommandInputError(`Give the ${argument}.`);
  }
  const extra = positionals[expected];
  if (extra !== undefined) {
    throw new CommandInputError(`This command doesn't take "${extra}".`);
  }
  const given = Object.entries(values);
  return {
    argument: positionals[0] ?? "",
    values: new Map(
      given.flatMap(([name, value]) =>
        typeof value === "string" ? [[name, value]] : [],
      ),
    ),
    flags: new Set(
      given.flatMap(([name, value]) => (value === true ? [name] : [])),
    ),
  };
}

/** Finds which command was typed, and reads its argument and options. */
function readCommandLine(
  commands: readonly Command[],
  args: readonly string[],
): CommandLine {
  if (args[0] === HELP_OPTION.name) {
    const rest = args.slice(1);
    return {
      kind: "help",
      command: commands.find((each) => isTyped(rest, each)),
    };
  }
  const command = commands.find((each) => isTyped(args, each));
  if (command === undefined) {
    const isHelp =
      args.length === 0 || args.some((word) => HELP_WORDS.has(word));
    if (isHelp) {
      return { kind: "help" };
    }
    throw new CommandInputError(`There is no command "${args.join(" ")}".`);
  }
  const rest = args.slice(command.name.split(" ").length);
  if (rest.includes("-h")) {
    return { kind: "help", command };
  }
  const found = parsed(command, rest);
  if (found.values[HELP_OPTION.name] === true) {
    return { kind: "help", command };
  }
  return {
    kind: "run",
    command,
    input: commandInput(command, found),
    isJson: found.values[JSON_OPTION.name] === true,
  };
}

export { readCommandLine };
