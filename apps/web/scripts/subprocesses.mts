import { type ChildProcess, spawn } from "node:child_process";
import process from "node:process";
import type { Readable } from "node:stream";
import { clearTimeout, setTimeout } from "node:timers";

const OUTPUT_LINES = 20;
const MAX_BUFFER_BYTES = 1_048_576;

interface SubprocessOptions {
  readonly cwd?: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly allowFailure?: boolean;
  readonly signal?: AbortSignal;
  readonly forwardOutput?: boolean;
}

interface SubprocessResult {
  readonly status: number | null;
  readonly signal: NodeJS.Signals | null;
  readonly stdout: string;
  readonly stderr: string;
}

interface CompletedSubprocessResult extends SubprocessResult {
  readonly status: number;
}

// Why a command failed, with the error behind it when there is one.
interface SubprocessProblem extends ErrorOptions {
  readonly reason: string;
}

interface SubprocessErrorOptions extends SubprocessProblem {
  // Whether this runner killed the command, rather than it ending by itself.
  readonly killed: boolean;
}

class SubprocessError extends Error {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;

  constructor(
    file: string,
    result: SubprocessResult,
    options: SubprocessErrorOptions,
  ) {
    const { status, signal, stdout, stderr } = result;
    const { reason, killed } = options;
    super(
      `${file}: ${reason} (killed=${JSON.stringify(killed)}, signal=${signal ?? "null"}, exit code=${status ?? "null"})\n` +
        `stdout (last lines):\n${outputTail(stdout)}\nstderr (last lines):\n${outputTail(stderr)}`,
      options,
    );
    this.name = "SubprocessError";
    this.code = status;
    this.stdout = stdout;
    this.stderr = stderr;
  }
}

function outputTail(output: string): string {
  return (
    output.trimEnd().split("\n").slice(-OUTPUT_LINES).join("\n") || "(empty)"
  );
}

// Kills the command and its descendants: shells and tools such as mise can
// leave some holding pipes or locks. The group is "gone" if the command never
// started or everything in it has exited.
function killGroup(child: ChildProcess): "killed" | "gone" {
  const { pid } = child;
  if (pid === undefined) {
    return "gone";
  }
  try {
    process.kill(-pid, "SIGKILL");
    return "killed";
  } catch (error) {
    if (error instanceof Error && "code" in error) {
      if (error.code === "ESRCH") {
        return "gone";
      }
      // macOS can report EPERM for a group whose last member just exited.
      if (error.code === "EPERM") {
        if (child.kill("SIGKILL")) {
          return "killed";
        }
        return "gone";
      }
    }
    throw error;
  }
}

interface RunningSubprocess {
  readonly stdout: Readable;
  readonly finished: Promise<SubprocessResult>;
  readonly whileRunning: <T>(
    work: Promise<T>,
    description: string,
  ) => Promise<T>;
  readonly close: () => Promise<void>;
}

interface Subprocesses {
  readonly run: (
    file: string,
    args: readonly string[],
    options?: SubprocessOptions,
  ) => Promise<CompletedSubprocessResult>;
  readonly start: (
    file: string,
    args: readonly string[],
    options?: SubprocessOptions,
  ) => RunningSubprocess;
}

interface SubprocessBudget {
  readonly name: string;
  readonly timeout: number;
}

// Bind the subprocess deadline to the test or task that owns it. Successful
// waits always end on process output or exit.
function createSubprocesses({ name, timeout }: SubprocessBudget): Subprocesses {
  const budget = `"${name}" budget (${timeout} ms)`;

  function launch(
    file: string,
    args: readonly string[],
    options: SubprocessOptions,
    stdin: "open" | "closed",
  ): RunningSubprocess {
    const { cwd, env, signal, forwardOutput } = options;
    const cancellation = new AbortController();
    const child = spawn(file, args, {
      cwd,
      env,
      detached: true,
      signal: cancellation.signal,
      killSignal: "SIGKILL",
    });
    if (stdin === "closed") {
      child.stdin.end();
    }
    let hasClosed = false;
    let stdout = "";
    let stderr = "";
    let wasKilled = false;
    let failure: SubprocessProblem | undefined;
    child.stdout.setEncoding("utf8").on("data", (chunk: string): void => {
      stdout = (stdout + chunk).slice(-MAX_BUFFER_BYTES);
      if (forwardOutput === true) {
        process.stdout.write(chunk);
      }
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string): void => {
      stderr = (stderr + chunk).slice(-MAX_BUFFER_BYTES);
      if (forwardOutput === true) {
        process.stderr.write(chunk);
      }
    });

    function kill(): void {
      if (!hasClosed && killGroup(child) === "killed") {
        wasKilled = true;
      }
    }

    function cancel(problem: SubprocessProblem): void {
      failure ??= problem;
      kill();
      cancellation.abort();
    }

    function abort(): void {
      cancel({
        reason: `subprocess cancelled under the ${budget}`,
        cause: signal?.reason,
      });
    }

    const deadline = setTimeout(() => {
      cancel({ reason: `subprocess reached the ${budget} deadline` });
    }, timeout);
    const exit = new Promise<SubprocessResult>((resolve) => {
      child.on("error", (error): void => {
        failure ??= { reason: error.message, cause: error };
      });
      child.once("close", (status, exitSignal): void => {
        hasClosed = true;
        clearTimeout(deadline);
        signal?.removeEventListener("abort", abort);
        resolve({ status, signal: exitSignal, stdout, stderr });
      });
    });
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted === true) {
      abort();
    }
    const finished = exit.then((result) => {
      if (failure !== undefined) {
        throw new SubprocessError(file, result, {
          ...failure,
          killed: wasKilled,
        });
      }
      return result;
    });
    finished.catch(() => undefined);

    return {
      stdout: child.stdout,
      finished,
      whileRunning: async <T,>(
        work: Promise<T>,
        description: string,
      ): Promise<T> =>
        await Promise.race([
          work,
          finished.then((result) => {
            throw new SubprocessError(file, result, {
              reason: `exited while waiting for ${description}`,
              killed: wasKilled,
            });
          }),
        ]),
      close: async (): Promise<void> => {
        kill();
        await exit;
      },
    };
  }

  return {
    start: (
      file: string,
      args: readonly string[],
      options: SubprocessOptions = {},
    ): RunningSubprocess => launch(file, args, options, "open"),
    run: async (
      file: string,
      args: readonly string[],
      options: SubprocessOptions = {},
    ): Promise<CompletedSubprocessResult> => {
      const child = launch(file, args, options, "closed");
      const result = await child.finished;
      const { status } = result;
      if (status === null || (status !== 0 && options.allowFailure !== true)) {
        throw new SubprocessError(file, result, {
          reason: "subprocess failed",
          killed: false,
        });
      }
      return { ...result, status };
    },
  };
}

export { createSubprocesses, type Subprocesses, type SubprocessResult };
