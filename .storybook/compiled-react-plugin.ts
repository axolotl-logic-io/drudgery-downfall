import react from "@vitejs/plugin-react";
import type { PluginOption } from "vite";

// The site's code, which the React Compiler compiles.
const SITE_CODE = /\/src\/.+\.tsx?$/u;
const PACKAGES = /\/node_modules\//u;
// The components that run only on the server. The compiler's output calls a
// hook, so a test that awaits one of these outside a render would fail with
// "Cannot read properties of null (reading 'useMemoCache')". The error pages
// run in the browser.
const SERVER_COMPONENTS = [
  /\/src\/app\/(?!.*error\.tsx$)/u,
  /\/src\/components\/features\/site\/(?:header-at|site-header)\.tsx$/u,
];

// Vite's React plugin with the React Compiler, for the browser tests and the
// stories. It compiles what the site's build compiles (reactCompiler in
// next.config.ts): the components and hooks that run in the browser.
export function compiledReactPlugin(): PluginOption {
  return react({
    compiler: true,
    include: SITE_CODE,
    exclude: [PACKAGES, ...SERVER_COMPONENTS],
  });
}
