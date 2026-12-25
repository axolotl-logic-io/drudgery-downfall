# Dependency overrides

`overrides` in `package.json` replaces versions that have published security advisories. The `vercel` group changes only what the Vercel CLI installs. The CLI runs the preview and production builds, so the audit covers it too.

| Package                                   | Version  | Reason                                                                                               | Remove when                                                        |
| ----------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `esbuild` under `@esbuild-kit/core-utils` | ^0.25.12 | Any website can read the development server of 0.18 (GHSA-67mh-4wv8-2f99).                           | drizzle-kit drops `@esbuild-kit`.                                  |
| `semver` 7.0.0 to 7.8.5                   | 7.8.6    | Denial of service from a long range (GHSA-rfgr-cjwv-66j6).                                           | `@vercel/fun` stops pinning 7.5.4.                                 |
| `@vercel/fun`                             | 1.4.1    | 1.3.6 can't extract archives with `tar` 8. 1.4.1 uses `modern-tar`.                                  | `@vercel/cli-support` pins 1.4.1 or later.                         |
| `semver` under `@vercel/redwood`          | 6.3.2    | The same advisory, in version 6.                                                                     | `@vercel/redwood` pins 6.3.2 or later.                             |
| `@vercel/nft`                             | 1.11.5   | 1.10.0 needs `glob` 13. All its releases have advisories (GHSA-3g3m-2fjr-6pw4, GHSA-qxr8-q827-836c). | The CLI's builders pin 1.11.5 or later.                            |
| `ajv`                                     | 8.20.0   | Denial of service through `$data` (GHSA-2g4f-4pwh-qvx6).                                             | `@vercel/static-config` pins 8.18.0 or later.                      |
| `esbuild` 0.27.3 to 0.28.0                | 0.28.2   | The development server can expose files on Windows (GHSA-g7r4-m6w7-qqqr).                            | The CLI's `tsx` needs 0.28.1 or later.                             |
| `js-yaml`                                 | 4.3.2    | Denial of service from merge keys (GHSA-2883-xcg3-v3hh).                                             | `@vercel/python-analysis` pins 4.3.2 or later.                     |
| `minimatch` 7 to 11.0.0                   | 11.0.10  | Denial of service from patterns. No version 10 fixes GHSA-g3hv-75wg-m249.                            | `@vercel/python-analysis` pins 11.0.10 or later.                   |
| `path-to-regexp` 6                        | 6.3.0    | Denial of service from routes (GHSA-9wv6-86v2-598j).                                                 | The CLI's builders pin 6.3.0 or later.                             |
| `path-to-regexp` 8                        | 8.4.2    | Denial of service from routes (GHSA-j3q9-mxjg-w52f).                                                 | The CLI's builders pin 8.4.0 or later.                             |
| `smol-toml`                               | 1.9.1    | Denial of service from TOML files (GHSA-r4xh-jqrq-34v2).                                             | The CLI's packages pin 1.9.0 or later.                             |
| `tar`                                     | 8.1.7    | Extraction outside the target folder and denial of service. Version 7 has no complete fix.           | `@vercel/container` and `@mapbox/node-pre-gyp` use 8.0.2 or later. |
| `undici` below 6.29.1                     | 6.29.1   | HTTP, TLS and WebSocket advisories. Version 5 has no complete fix.                                   | `@vercel/node` and `@vercel/cli-support` pin 6.29.1 or later.      |
| `zod` below 4.6.6                         | 4.6.7    | Memory exhaustion from large collections (GHSA-mrhx-c7xc-m3w5). Version 3 has no fix.                | The CLI's packages need 4.6.6 or later.                            |

`@vercel/fun` and `tar` must change together. `minimatch`, `tar`, `undici` and `zod` cross a major version of what the CLI asks for. After you change an override, check that:

- `vercel --version` and `vercel deploy --help` run;
- `@vercel/backends` and the CommonJS build of `@vercel/python-analysis` load;
- a preview deployment builds.

## Change an override

1. Edit `overrides` in `package.json`.
2. Delete the package's entries from `package-lock.json`. npm otherwise keeps the locked version, even when the override rules it out.
3. Run `npm install`, then `npm ls --all`.
4. Run `mise run audit:dependencies`.

The daily **Dependency audit** workflow opens an issue when it finds an advisory. It also reads the advisories that Next.js and Better Auth publish on GitHub, because npm's data can lack them.
