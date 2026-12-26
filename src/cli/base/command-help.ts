import type { Command, CommandOption } from "./command.ts";
import { tableText } from "./table.ts";

const JSON_OPTION: CommandOption = {
  name: "json",
  help: "Print the answer as JSON, for scripts",
};
const HELP_OPTION: CommandOption = { name: "help", help: "Show this help" };

function optionWords({ name, value }: CommandOption): string {
  return value === undefined ? `--${name}` : `--${name} ${value}`;
}

function commandWords(program: string, { name, argument }: Command): string {
  const words = `${program} ${name}`;
  return argument === undefined ? words : `${words} ${argument}`;
}

function commandHelp(program: string, command: Command): string {
  const options = [...(command.options ?? []), JSON_OPTION, HELP_OPTION];
  const rows = options.map((option) => [optionWords(option), option.help]);
  return [
    command.help,
    "",
    `Usage: ${commandWords(program, command)} [options]`,
    "",
    tableText(["Option", "What it does"], rows),
  ].join("\n");
}

function programHelp(program: string, commands: readonly Command[]): string {
  const rows = commands.map((command) => [
    commandWords(program, command),
    command.help,
  ]);
  return [
    tableText(["Command", "What it does"], rows),
    "",
    `To see a command's options, put help first, such as: ${program} help ${commands[0]?.name ?? ""}`,
  ].join("\n");
}

export { commandHelp, HELP_OPTION, JSON_OPTION, programHelp };
