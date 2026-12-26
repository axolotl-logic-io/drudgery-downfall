import { describe, expect, test } from "vitest";
import { runTyped } from "#tests/runners/vitest/shared/program-test-kit.ts";
import {
  type Command,
  CommandError,
  type CommandInput,
} from "@/cli/base/command.ts";
import { runProgram } from "@/cli/base/run-program.ts";

function shownInput({ argument, values, flags }: CommandInput): object {
  return { argument, values: [...values], flags: [...flags] };
}

const COMMANDS: readonly Command[] = [
  {
    name: "notes list",
    help: "List the notes",
    options: [
      { name: "since", value: "DATE", help: "Start here" },
      { name: "all", help: "List every note" },
    ],
    run: (input) =>
      Promise.resolve({ text: "Two notes", data: shownInput(input) }),
  },
  {
    name: "notes show",
    argument: "NOTE_ID",
    help: "Show a note",
    run: (input) =>
      Promise.resolve({ text: input.argument, data: shownInput(input) }),
  },
  {
    name: "break",
    help: "Stop with a message",
    run: () => Promise.reject(new CommandError("The site is\u001b[2J closed.")),
  },
  {
    name: "crash",
    help: "Stop with a fault",
    run: () => Promise.reject(new TypeError("A fault")),
  },
];

const COLORED = ["a", "[31mb"].join("\u001b").concat("\u202ec\u009bd\r");
const HOW_TO_SEE_HELP = "To see what you can run: drudgery help\n";

describe(runProgram, () => {
  test("gives a command its options, and prints JSON", async () => {
    const { status, stdout } = await runTyped(COMMANDS, [
      "notes",
      "list",
      "--since",
      "2026-06-01",
      "--all",
      "--json",
    ]);

    expect(status).toBe(0);
    expect(JSON.parse(stdout)).toStrictEqual({
      argument: "",
      values: [["since", "2026-06-01"]],
      flags: ["all", "json"],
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
    [["note"], 'There is no command "note".'],
    [["notes", "show"], "Give the NOTE_ID."],
    [["notes", "show", "a", "b"], 'This command doesn\'t take "b".'],
    [["notes", "list", "a"], 'This command doesn\'t take "a".'],
  ])("explains %j", async (args, message) => {
    await expect(runTyped(COMMANDS, args)).resolves.toStrictEqual({
      status: 2,
      stdout: "",
      stderr: `${message}\n${HOW_TO_SEE_HELP}`,
    });
  });

  test("names an option that it doesn't know or that has no value", async () => {
    const unknown = await runTyped(COMMANDS, ["notes", "list", "--sinse"]);
    const empty = await runTyped(COMMANDS, ["notes", "list", "--since"]);

    expect([unknown.status, empty.status]).toStrictEqual([2, 2]);
    expect(unknown.stderr).toContain("--sinse");
    expect(empty.stderr).toContain("--since");
  });

  test("lists the commands", async () => {
    const all = await runTyped(COMMANDS, []);

    expect(all).toMatchObject({ status: 0, stderr: "" });
    expect(all.stdout).toContain("drudgery notes show NOTE_ID  Show a note\n");
    await expect(runTyped(COMMANDS, ["help"])).resolves.toStrictEqual(all);
    await expect(runTyped(COMMANDS, ["--help"])).resolves.toStrictEqual(all);
    await expect(runTyped(COMMANDS, ["-h"])).resolves.toStrictEqual(all);
  });

  test("shows a command's options, and doesn't run it", async () => {
    const list = await runTyped(COMMANDS, ["help", "notes", "list"]);

    expect(list.stdout).toContain("Usage: drudgery notes list [options]\n");
    expect(list.stdout).toContain("--since DATE  Start here\n");
    await expect(
      runTyped(COMMANDS, ["notes", "list", "--help"]),
    ).resolves.toStrictEqual(list);
    await expect(
      runTyped(COMMANDS, ["notes", "list", "-h"]),
    ).resolves.toStrictEqual(list);
  });

  test("passes a fault on", async () => {
    await expect(runTyped(COMMANDS, ["crash"])).rejects.toThrow("A fault");
  });
});
