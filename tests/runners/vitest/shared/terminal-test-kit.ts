import { PassThrough } from "node:stream";
import { render } from "ink";
import type { ReactElement } from "react";
import { onTestFinished, vi } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";

const COLUMNS = 100;
const ROWS = 30;

const KEYS = {
  down: "\u001b[B",
  end: "\u001b[F",
  enter: "\r",
  escape: "\u001b",
  left: "\u001b[D",
  pageDown: "\u001b[6~",
  right: "\u001b[C",
  up: "\u001b[A",
} as const;

interface Terminal {
  /** What the screen shows now. */
  readonly screen: () => string;
  /** Types this, or presses the key with this name. */
  readonly press: (typed: string) => void;
  /** Ends when the program does, and fails if it stopped with an error. */
  readonly exited: Promise<unknown>;
}

interface TerminalSize {
  readonly columns?: number;
  readonly rows?: number;
}

function isKey(typed: string): typed is keyof typeof KEYS {
  return typed in KEYS;
}

// Ink uses only the parts of a terminal that this has.
function isTerminal(
  stream: object,
): stream is NodeJS.ReadStream & NodeJS.WriteStream {
  return "isTTY" in stream;
}

function pretendTerminal(
  parts: object,
): NodeJS.ReadStream & NodeJS.WriteStream {
  const stream: object = Object.assign(new PassThrough(), parts);
  Object.defineProperty(stream, "isTTY", { value: true });
  requireTestCondition(isTerminal(stream), "The stream is not a terminal");
  return stream;
}

/** Shows this in a pretend terminal until the test ends. */
function openTerminal(
  shown: ReactElement,
  { columns = COLUMNS, rows = ROWS }: TerminalSize = {},
): Terminal {
  let screen = "";
  const stdout = pretendTerminal({ columns, rows });
  stdout.on("data", (chunk: unknown) => {
    screen = String(chunk);
  });
  const stdin = pretendTerminal({
    setRawMode: vi.fn<() => void>(),
    ref: vi.fn<() => void>(),
    unref: vi.fn<() => void>(),
  });
  const app = render(shown, {
    // Each write is then the whole screen, without cursor movements.
    debug: true,
    interactive: true,
    patchConsole: false,
    stdin,
    stdout,
  });
  onTestFinished(() => {
    app.unmount();
  });
  return {
    screen: () => screen,
    press: (typed: string): void => {
      // A new view starts to listen for keys a moment after it is drawn.
      setImmediate(() => {
        setImmediate(() => {
          stdin.write(isKey(typed) ? KEYS[typed] : typed);
        });
      });
    },
    exited: app.waitUntilExit(),
  };
}

export { openTerminal };
