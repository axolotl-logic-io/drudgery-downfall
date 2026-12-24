import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { copyFile, rm, writeFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import process from "node:process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import packageJson from "#package.json" with { type: "json" };
import { ROOT } from "#scripts/repository-root.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  ensureScratchDirectory,
  scratchDirectory,
} from "#tests/shared/scratch-directory.mts";
import { NEXT_BUILD_TEST_TIMEOUT_MS } from "#tests/shared/test-timeouts.mts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";

const EXPECTED_SOURCE_READS = 2;
const NEXT_ADDRESS = /http:\/\/127\.0\.0\.1:(?<port>\d+)/u;
// The site's real config and its imports, at their paths in the site.
const CONFIG_FILES = [
  "next.config.ts",
  "src/server/shared/env.ts",
  "src/server/shared/security-headers.ts",
];
// The site's tsconfig.json setting the config's `.ts` imports need. Next's
// type check adds its defaults to the rest.
const TSCONFIG = JSON.stringify({
  compilerOptions: { allowImportingTsExtensions: true },
});
// Next looks for a proxy in the folders above the project too, where it would
// find the site's. This one runs for no request that the test makes.
const PROXY = `
export const config = { matcher: "/unused" };
export function proxy(): void {}
`;
const PATCH_DIRECTORY = "scripts/dependencies";
const PATCH_FILES = [
  "configure-browser-zod.mts",
  "next-cache-commonjs.patch",
  "next-cache-esm.patch",
  "patch-next-cache.mts",
];
const next = fileURLToPath(import.meta.resolve("next/dist/bin/next"));

async function read(origin: string, signal: AbortSignal): Promise<string> {
  const response = await fetch(origin, { signal });
  if (!response.ok) {
    throw new Error(`Reading the cached value returned ${response.status}`);
  }
  return await response.text();
}

describe("patch next cache", () => {
  test("an HTTP request after expiry sees the new value during an older cache fill", {
    timeout: NEXT_BUILD_TEST_TIMEOUT_MS,
  }, async ({ signal }) => {
    const subprocess = subprocesses();
    const project = scratchDirectory("next-cache", {
      inCheckout: true,
    });
    const runPath = randomUUID();
    const route = join(project, "app", runPath);
    const selected = Promise.withResolvers<ServerResponse>();
    // Other programs may request any port that opens on this machine, as the
    // T3 Code app does to find web servers. Only a request for this path is the
    // site's fill.
    const fillPath = `/${randomUUID()}`;
    let value = "old";
    let sourceReads = 0;
    const source = createServer((request, response): void => {
      if (request.url !== fillPath) {
        response.statusCode = HTTP_STATUS.notFound;
        response.end();
        return;
      }
      sourceReads += 1;
      if (value === "old") {
        selected.resolve(response);
        return;
      }
      response.end(value);
    });
    try {
      const patchDirectory = join(project, PATCH_DIRECTORY);
      ensureScratchDirectory(route);
      for (const file of CONFIG_FILES) {
        ensureScratchDirectory(join(project, dirname(file)));
      }
      ensureScratchDirectory(patchDirectory);
      await Promise.all([
        copyFile(
          new URL("./cache-race-route.ts", import.meta.url),
          join(route, "route.ts"),
        ),
        ...CONFIG_FILES.map((file) =>
          copyFile(join(ROOT, file), join(project, file)),
        ),
        writeFile(
          join(project, "package.json"),
          JSON.stringify({ private: true, imports: packageJson.imports }),
        ),
        writeFile(join(project, "proxy.ts"), PROXY),
        writeFile(join(project, "tsconfig.json"), TSCONFIG),
        ...PATCH_FILES.map((file) =>
          copyFile(
            join(ROOT, PATCH_DIRECTORY, file),
            join(patchDirectory, file),
          ),
        ),
      ]);
      const env = {
        ...process.env,
        NEXT_TELEMETRY_DISABLED: "1",
        NEXT_PRIVATE_DEBUG_CACHE: "1",
      };
      await subprocess.run(process.execPath, [next, "build"], {
        cwd: project,
        env,
        signal,
      });
      source.listen(0, "127.0.0.1");
      await once(source, "listening", { signal });
      const address = source.address();
      requireTestCondition(
        address !== null && typeof address !== "string",
        "The test value server has no port",
      );
      const sourceOrigin = `http://127.0.0.1:${address.port}`;
      // A request from outside the site, sent first as a port probe would be,
      // must not be taken for the site's fill.
      const probe = await fetch(sourceOrigin, { signal });

      expect(probe.status).toBe(HTTP_STATUS.notFound);

      const site = subprocess.start(
        process.execPath,
        [next, "start", "--hostname", "127.0.0.1", "--port", "0"],
        { cwd: project, env, signal },
      );
      const output = createInterface({ input: site.stdout });
      const listening = Promise.withResolvers<string>();
      const joined = Promise.withResolvers<void>();
      output.on("line", (line): void => {
        const { port } = NEXT_ADDRESS.exec(line)?.groups ?? {};
        if (port !== undefined) {
          listening.resolve(`http://127.0.0.1:${port}`);
        }
        if (line.includes("joining pending cross-request invocation")) {
          joined.resolve();
        }
      });
      try {
        const origin = await site.whileRunning(
          listening.promise,
          "Next.js to listen",
        );
        const wrongRoute = await fetch(origin, { signal });

        expect(wrongRoute.status).toBe(HTTP_STATUS.notFound);

        const url = new URL(runPath, origin);
        url.searchParams.set("origin", `${sourceOrigin}${fillPath}`);
        const before = read(url.href, signal);
        const reads = [before];
        before.catch(() => undefined);
        try {
          const oldResponse = await site.whileRunning(
            selected.promise,
            "the old read",
          );
          value = "new";
          const write = await fetch(url, {
            method: "POST",
            signal,
          });

          expect(write.status).toBe(HTTP_STATUS.noContent);

          const after = read(url.href, signal);
          reads.push(after);
          after.catch(() => undefined);
          await site.whileRunning(
            joined.promise,
            "the second read to share the fill",
          );
          oldResponse.end("old");

          await expect(Promise.all(reads)).resolves.toStrictEqual([
            "old",
            "new",
          ]);
          await expect(read(url.href, signal)).resolves.toBe("new");
          expect(sourceReads).toBe(EXPECTED_SOURCE_READS);
        } finally {
          source.closeAllConnections();
          await Promise.allSettled(reads);
        }
      } finally {
        output.close();
        await site.close();
      }
    } finally {
      source.close();
      await rm(project, { recursive: true, force: true });
    }
  });
});
