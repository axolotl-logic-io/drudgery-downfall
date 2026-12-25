import type { Interface } from "node:readline";
import type { Subprocesses } from "#scripts/subprocesses.mts";

const NEXT_ORIGIN = /http:\/\/(?:localhost|127\.0\.0\.1):\d+/u;

// Waits until the Next.js server, started on hostname, writes the address that
// it listens on to its output, and returns that origin.
function nextOrigin(
  site: ReturnType<Subprocesses["start"]>,
  output: Interface,
  hostname: string,
): Promise<string> {
  const listening = Promise.withResolvers<string>();
  output.on("line", (line): void => {
    const [origin] = NEXT_ORIGIN.exec(line) ?? [];
    if (origin !== undefined && new URL(origin).hostname === hostname) {
      listening.resolve(origin);
    }
  });
  return site.whileRunning(listening.promise, "Next.js to listen");
}

export { nextOrigin };
