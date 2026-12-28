import { ROOT } from "#scripts/repository-root.mts";

/** The arguments that make Node run a script that imports the site's code. */
function siteScript(
  script: string,
  args: readonly string[],
): readonly string[] {
  return [
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
    "--import",
    `${ROOT}/scripts/site-imports.mts`,
    `${ROOT}/${script}`,
    ...args,
  ];
}

export { siteScript };
