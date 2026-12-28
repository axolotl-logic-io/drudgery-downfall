import { afterEach, describe, expect, test, vi } from "vitest";
import { runTyped } from "#tests/runners/vitest/shared/program-test-kit.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import {
  type Command,
  command,
  commandGroup,
  noOptions,
  type Parser,
} from "@/cli/drudgery/base/command.ts";
import { runProgram } from "@/cli/drudgery/base/run-program.ts";

const COMMANDS: readonly Command[] = [
  commandGroup({
    command: "notes",
    describe: "Read notes",
    commands: [
      command({
        command: "list",
        describe: "List the notes",
        builder: (parser: Parser) =>
          parser.options({
            since: {
              type: "string",
              requiresArg: true,
              describe: "Start here",
            },
            all: { type: "boolean", describe: "List every note" },
            order: { choices: ["newest", "oldest"], requiresArg: true },
          }),
        run: ({ since, all, order }) =>
          Promise.resolve({ text: "Two notes", data: { since, all, order } }),
      }),
      command({
        command: "show <NOTE_ID>",
        describe: "Show a note",
        builder: (parser: Parser) =>
          parser.positional("NOTE_ID", { type: "string", demandOption: true }),
        run: ({ NOTE_ID: id }) => Promise.resolve({ text: id, data: { id } }),
      }),
    ],
  }),
  command({
    command: "break",
    describe: "Stop with a message",
    builder: noOptions,
    run: () => Promise.reject(new CommandError("The site is\u001b[2J closed.")),
  }),
  command({
    command: "crash",
    describe: "Stop with a fault",
    builder: noOptions,
    run: () => Promise.reject(new TypeError("A fault")),
  }),
];

afterEach(() => {
  vi.unstubAllEnvs();
});

const COLORED = ["a", "[31mb"].join("\u001b").concat("\u202ec\u009bd\r");
const HOW_TO_SEE_HELP = "To see what you can run: drudgery help\n";
const GROUP_ROW = /drudgery notes +Read notes\n/u;
const COMMAND_ROW = /drudgery notes show <NOTE_ID> +Show a note\n/u;
const OPTION_ROW = /--since +Start here +\[string\]\n/u;

describe(runProgram, () => {
  test("gives a command its options, and prints JSON", async () => {
    const { status, stdout } = await runTyped(COMMANDS, [
      "notes",
      "list",
      "--since",
      "2026-06-01",
      "--all",
      "--order",
      "newest",
      "--json",
    ]);

    expect(status).toBe(0);
    expect(JSON.parse(stdout)).toStrictEqual({
      since: "2026-06-01",
      all: true,
      order: "newest",
    });
  });

  test("prints text without --json", async () => {
    await expect(
      runTyped(COMMANDS, ["notes", "show", "note-1"]),
    ).resolves.toStrictEqual({ status: 0, stdout: "note-1\n", stderr: "" });
  });

  test("removes characters that could change the terminal", async () => {
    await expect(
      runTyped(COMMANDS, ["notes", "show", COLORED]),
    ).resolves.toMatchObject({ stdout: "a [31mb c d \n" });
    const { stdout } = await runTyped(COMMANDS, [
      "notes",
      "show",
      "--json",
      "a\u001b\u202e\u009b",
    ]);
    expect(stdout).toContain(String.raw`"a\u001b\u202e\u009b"`);
    await expect(runTyped(COMMANDS, ["break"])).resolves.toStrictEqual({
      status: 1,
      stdout: "",
      stderr: "The site is [2J closed.\n",
    });
  });

  test.each([
    [[], "Choose a command."],
    [["--json"], "Choose a command."],
    [["notes"], "Choose a command."],
    [["--"], "Choose a command."],
    [["--", "notes"], "Choose a command."],
    [["notes", "--", "list"], "Choose a command."],
    [["note"], "Did you mean notes?"],
    [["notes", "lsit"], "Did you mean list?"],
    [["unrelated"], "Unknown argument: unrelated"],
    [
      ["notes", "show"],
      "Not enough non-option arguments: got 0, need at least 1",
    ],
    [["notes", "show", "a", "b"], "Unknown argument: b"],
    [["notes", "list", "a"], "Unknown argument: a"],
    [["notes", "list", "--sinse"], "Unknown argument: sinse"],
    [["notes", "list", "--since"], "Not enough arguments following: since"],
    [
      ["notes", "list", "--order", "best"],
      'Invalid values:\n  Argument: order, Given: "best", Choices: "newest", "oldest"',
    ],
  ])("explains %j", async (args, message) => {
    await expect(runTyped(COMMANDS, args)).resolves.toStrictEqual({
      status: 2,
      stdout: "",
      stderr: `${message}\n${HOW_TO_SEE_HELP}`,
    });
  });

  test("keeps a number as it was typed", async () => {
    await expect(
      runTyped(COMMANDS, ["notes", "show", "00123"]),
    ).resolves.toMatchObject({ stdout: "00123\n" });
  });

  test("uses the last value of a repeated option", async () => {
    const { stdout } = await runTyped(COMMANDS, [
      "notes",
      "list",
      "--since",
      "1",
      "--since",
      "02",
      "--json",
    ]);

    expect(JSON.parse(stdout)).toMatchObject({ since: "02" });
  });

  test("lists the commands", async () => {
    const all = await runTyped(COMMANDS, ["help"]);

    expect(all).toMatchObject({ status: 0, stderr: "" });
    expect(all.stdout).toMatch(GROUP_ROW);
    await expect(runTyped(COMMANDS, ["--help"])).resolves.toStrictEqual(all);
    await expect(runTyped(COMMANDS, ["-h"])).resolves.toStrictEqual(all);
  });

  test("lists the commands of a group", async () => {
    const group = await runTyped(COMMANDS, ["notes", "help"]);

    expect(group).toMatchObject({ status: 0, stderr: "" });
    expect(group.stdout).toMatch(COMMAND_ROW);
    await expect(
      runTyped(COMMANDS, ["notes", "--help"]),
    ).resolves.toStrictEqual(group);
    await expect(
      runTyped(COMMANDS, ["--help", "notes"]),
    ).resolves.toStrictEqual(group);
  });

  test("shows a command's options, and doesn't run it", async () => {
    const list = await runTyped(COMMANDS, ["notes", "list", "help"]);

    expect(list.stdout).toContain("drudgery notes list\n\nList the notes\n");
    expect(list.stdout).toMatch(OPTION_ROW);
    await expect(
      runTyped(COMMANDS, ["notes", "list", "--help"]),
    ).resolves.toStrictEqual(list);
    await expect(
      runTyped(COMMANDS, ["notes", "list", "-h"]),
    ).resolves.toStrictEqual(list);
  });

  test("prints a completion script for the shell", async () => {
    vi.stubEnv("SHELL", "/bin/zsh");
    const { status, stdout } = await runTyped(COMMANDS, ["completion"]);

    expect(status).toBe(0);
    expect(stdout).toContain("compdef _drudgery_yargs_completions drudgery\n");
  });

  test.each([
    [["notes", ""], "list\nshow\n"],
    [["notes", "list", "--order", ""], "newest\noldest\n"],
  ])("completes %j", async (words, completions) => {
    vi.stubEnv("SHELL", "/bin/bash");
    vi.stubEnv("ZSH_NAME", "");

    await expect(
      runTyped(COMMANDS, ["--get-yargs-completions", "drudgery", ...words]),
    ).resolves.toStrictEqual({ status: 0, stdout: completions, stderr: "" });
  });

  test("passes a fault on", async () => {
    await expect(runTyped(COMMANDS, ["crash"])).rejects.toThrow("A fault");
  });
});
