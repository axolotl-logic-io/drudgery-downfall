import react from "@vitejs/plugin-react";
import type { PluginOption } from "vite";

const SITE_CODE = /\/src\/.+\.tsx?$/u;
const PACKAGES = /\/node_modules\//u;
// The compiler's output calls a hook, which a test can't await outside a
// render.
const SERVER_COMPONENTS = [
  /\/src\/app\/(?!.*error\.tsx$)/u,
  /\/src\/components\/features\/site\/(?:header-at|site-header)\.tsx$/u,
];

export function compiledReactPlugin(): PluginOption {
  return react({
    compiler: true,
    include: SITE_CODE,
    exclude: [PACKAGES, ...SERVER_COMPONENTS],
  });
}
