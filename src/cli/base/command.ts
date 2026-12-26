interface CommandOption {
  readonly name: string;
  readonly help: string;
  /** Names the value in the help. An option without it is only on or off. */
  readonly value?: string;
}

interface CommandInput {
  /** Empty when the command takes no argument. */
  readonly argument: string;
  readonly values: ReadonlyMap<string, string>;
  readonly flags: ReadonlySet<string>;
}

interface CommandAnswer {
  readonly text: string;
  /** What --json prints. */
  readonly data: object;
}

interface Command {
  /** The words that run it, such as "analytics export". */
  readonly name: string;
  readonly help: string;
  /** Names the one argument that the command needs. */
  readonly argument?: string;
  readonly options?: readonly CommandOption[];
  readonly run: (input: CommandInput) => Promise<CommandAnswer>;
}

/** Stops a command. The message is for the person who ran it. */
class CommandError extends Error {
  override readonly name = "CommandError";
}

export type { Command, CommandAnswer, CommandInput, CommandOption };
export { CommandError };
