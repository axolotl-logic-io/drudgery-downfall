import { spawn } from "node:child_process";
import { once } from "node:events";
import process from "node:process";
import { CommandError } from "@/cli/base/command-error.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { inheritedEnvironment } from "@/cli/shared/node-environment.mts";
import { stopGroup } from "./process-group.ts";

const START_TIMEOUT_MS = 180_000;
const STDERR = 2;
const READY = /Local:\s+(?<origin>http:\/\/localhost:\d+)[\s\S]*Ready in/u;

interface TemporaryPreview extends AsyncDisposable {
  readonly origin: string;
}

/**
 * Builds this checkout's site and serves it with an empty database. Disposing
 * of the preview stops it, which drops the database.
 */
async function startTemporaryPreview(interruption: AbortSignal): Promise<TemporaryPreview> {
  const child = spawn("bash", ["preview/preview.sh", "--temporary"], {
    cwd: ROOT,
    env: inheritedEnvironment(),
    // In its own group, Ctrl+C can't stop the site while Bombadil still uses it.
    detached: true,
    stdio: ["ignore", "pipe", STDERR],
  });
  await once(child, "spawn");
  const { pid: group, stdout } = child;
  if (group === undefined || stdout === null) {
    throw new Error("The preview started without a process ID or output");
  }
  await using starting = new AsyncDisposableStack();
  starting.defer(() => stopGroup(group, "SIGTERM"));

  const ready = Promise.withResolvers<string>();
  let printed = "";
  const readOrigin = (text: string): void => {
    printed += text;
    const origin = READY.exec(printed)?.groups?.origin;
    if (origin !== undefined) {
      stdout.off("data", readOrigin);
      ready.resolve(origin);
    }
  };
  stdout.setEncoding("utf8").on("data", readOrigin);
  stdout.pipe(process.stderr);
  child.once("exit", () => {
    ready.reject(new CommandError("The preview stopped before it was ready, as shown above."));
  });
  const limit = AbortSignal.timeout(START_TIMEOUT_MS);
  limit.addEventListener("abort", () => {
    ready.reject(new CommandError("The preview took too long to start."));
  });
  interruption.addEventListener("abort", () => {
    ready.reject(interruption.reason);
  });
  interruption.throwIfAborted();
  const origin = await ready.promise;

  const started = starting.move();
  return { origin, [Symbol.asyncDispose]: () => started.disposeAsync() };
}

export { startTemporaryPreview };
