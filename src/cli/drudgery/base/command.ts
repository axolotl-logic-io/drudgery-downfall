// biome-ignore lint/nursery/noRestrictedDependencies: yargs suggests the command that a mistyped word is closest to
// biome-ignore lint/correctness/noUnresolvedImports: the types come from @types/yargs
import type { ArgumentsCamelCase, Argv } from "yargs";
import { cleanJson, cleanLines } from "./clean-text.ts";
import { CommandInputError } from "./command-input-error.ts";
import { printAnswer } from "./output.ts";

/** The options that every command takes. */
interface CommonOptions {
  readonly json: boolean | undefined;
}

type Parser = Argv<CommonOptions>;

/** Adds a command to a program or a group. */
type Command = (parser: Parser) => void;

interface CommandAnswer {
  readonly text: string;
  /** What --json prints. */
  readonly data: object;
}

interface CommandParts<Typed extends CommonOptions> {
  /** The word that runs it and any argument, such as "error <GROUP_ID>". */
  readonly command: string;
  readonly describe: string;
  /** Adds the command's own options and argument. */
  readonly builder: (parser: Parser) => Argv<Typed>;
  readonly run: (typed: ArgumentsCamelCase<Typed>) => Promise<CommandAnswer>;
}

interface GroupParts {
  readonly command: string;
  readonly describe: string;
  readonly commands: readonly Command[];
}

const NO_COMMAND = "Choose a command.";

/** Stops a command. The message is for the person who ran it. */
class CommandError extends Error {
  override readonly name = "CommandError";
}

/** The builder of a command without its own options. */
function noOptions(parser: Parser): Parser {
  return parser;
}

function command<Typed extends CommonOptions>({
  command: words,
  describe,
  builder,
  run,
}: CommandParts<Typed>): Command {
  return (parser: Parser) => {
    parser.command(words, describe, builder, async (typed) => {
      const { text, data } = await run(typed);
      printAnswer(typed.json === true ? cleanJson(data) : cleanLines(text));
    });
  };
}

function withCommands(parser: Parser, commands: readonly Command[]): Parser {
  for (const add of commands) {
    add(parser);
  }
  return parser.demandCommand(1, NO_COMMAND);
}

/** Commands that share a first word, such as "analytics". */
function commandGroup({
  command: word,
  describe,
  commands,
}: GroupParts): Command {
  return (parser: Parser) => {
    parser.command(
      word,
      describe,
      (group) => withCommands(group, commands),
      () => {
        // yargs counts a command after "--", but doesn't run it.
        throw new CommandInputError(NO_COMMAND);
      },
    );
  };
}

export type { Command, CommandAnswer, CommonOptions, Parser };
export {
  CommandError,
  command,
  commandGroup,
  NO_COMMAND,
  noOptions,
  withCommands,
};
