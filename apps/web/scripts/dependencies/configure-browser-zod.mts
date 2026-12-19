// Disable Zod's JIT before any browser schema parses data under the CSP.
function configureBrowserZod(source: string): string {
  if (!source.includes("export function config(")) {
    throw new Error("Review the browser Zod configuration before upgrading.");
  }
  return `${source}\nconfig({ jitless: true });\n`;
}

export default configureBrowserZod;
