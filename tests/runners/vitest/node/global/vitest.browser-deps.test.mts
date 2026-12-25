// @vitest-environment node
import { afterEach, describe, expect, test } from "vitest";
import type { ViteUserConfig } from "vitest/config";
import { createViteServer } from "vitest/node";
import { ROOT } from "#scripts/repository-root.mts";
import { prebundledBrowserDeps } from "#vitest.browser-deps.mts";

const APP_FILE = `${ROOT}/src/x.tsx`;
const UNLISTED_PACKAGE = "memfs";
const MISSING_DEP_ERROR =
  /"memfs", imported by src\/x\.tsx.+vitest\.browser-deps\.mts/u;

type ViteServer = Awaited<ReturnType<typeof createViteServer>>;

const servers: ViteServer[] = [];

async function serverWith(
  name: string,
  config: ViteUserConfig = {},
): Promise<ViteServer> {
  const server = await createViteServer({
    ...config,
    root: ROOT,
    configFile: false,
    logLevel: "silent",
    server: { middlewareMode: true, ws: false },
    cacheDir: `${ROOT}/node_modules/.vite/browser-deps-test/${name}`,
    plugins: [prebundledBrowserDeps()],
  });
  servers.push(server);
  return server;
}

describe("the list of pre-bundled browser test dependencies", () => {
  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()));
  });

  test("a bare import missing from the list fails, naming the package", async () => {
    const { pluginContainer } = (await serverWith("missing")).environments
      .client;

    await expect(
      pluginContainer.resolveId(UNLISTED_PACKAGE, APP_FILE),
    ).rejects.toThrow(MISSING_DEP_ERROR);
  });

  test("a bare import the resolved list holds passes", async () => {
    const { pluginContainer } = (
      await serverWith("listed", {
        optimizeDeps: { include: [UNLISTED_PACKAGE] },
      })
    ).environments.client;

    await expect(
      pluginContainer.resolveId(UNLISTED_PACKAGE, APP_FILE),
    ).resolves.toMatchObject({
      id: expect.stringContaining(UNLISTED_PACKAGE),
    });
  });

  test("dependency discovery is off", async () => {
    const { config } = (await serverWith("discovery")).environments.client;

    expect(config.optimizeDeps.noDiscovery).toBe(true);
  });
});
