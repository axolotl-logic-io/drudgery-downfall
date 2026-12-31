# Dependency overrides

`overrides` in `package.json` replaces versions that have published security advisories. The `vercel` group changes only what the Vercel CLI installs. The CLI runs the preview and production builds, so the audit covers it too.

| Package                                   | Version  | Reason                                                                                               |
| ----------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `esbuild` under `@esbuild-kit/core-utils` | ^0.25.12 | Any website can read the development server of 0.18 (GHSA-67mh-4wv8-2f99).                           |
| `semver` 7.0.0 to 7.8.5                   | 7.8.6    | Denial of service from a long range (GHSA-rfgr-cjwv-66j6).                                           |
| `@vercel/fun`                             | 1.4.1    | 1.3.6 can't extract archives with `tar` 8. 1.4.1 uses `modern-tar`.                                  |
| `semver` under `@vercel/redwood`          | 6.3.2    | The same advisory, in version 6.                                                                     |
| `@vercel/nft`                             | 1.11.5   | 1.10.0 needs `glob` 13. All its releases have advisories (GHSA-3g3m-2fjr-6pw4, GHSA-qxr8-q827-836c). |
| `ajv`                                     | 8.20.0   | Denial of service through `$data` (GHSA-2g4f-4pwh-qvx6).                                             |
| `esbuild` 0.27.3 to 0.28.0                | 0.28.2   | The development server can expose files on Windows (GHSA-g7r4-m6w7-qqqr).                            |
| `glob`                                    | 15.0.20  | `@vercel/nft` needs 14, which has no complete fix (GHSA-ph72-6qx5-m2gq, GHSA-w4g8-mp59-hhc3).        |
| `js-yaml`                                 | 4.3.3    | Denial of service (GHSA-2xrw-5p2q-h55j).                                                             |
| `minimatch` 7 to 11.0.24                  | 11.0.25  | Denial of service from patterns (GHSA-p9q2-3w37-w9wr). No version 10 fixes GHSA-g3hv-75wg-m249.      |
| `path-to-regexp` 6                        | 6.3.0    | Denial of service from routes (GHSA-9wv6-86v2-598j).                                                 |
| `path-to-regexp` 8                        | 8.4.2    | Denial of service from routes (GHSA-j3q9-mxjg-w52f).                                                 |
| `smol-toml`                               | 1.9.1    | Denial of service from TOML files (GHSA-r4xh-jqrq-34v2).                                             |
| `tar`                                     | 8.2.2    | Extraction outside the target folder and denial of service. Version 7 has no complete fix.           |
| `undici` below 6.29.1                     | 6.29.1   | HTTP, TLS and WebSocket advisories. Version 5 has no complete fix.                                   |
| `zod` below 4.6.6                         | 4.6.7    | Memory exhaustion from large collections (GHSA-mrhx-c7xc-m3w5). Version 3 has no fix.                |

`glob`, `minimatch`, `tar`, `undici` and `zod` cross a major version of what the CLI asks for.

The daily **Dependency audit** workflow opens an issue when it finds an advisory. It also reads the advisories that Next.js and Better Auth publish on GitHub, because npm's data can lack them.
