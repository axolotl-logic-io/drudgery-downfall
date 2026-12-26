import { spawn } from "node:child_process";
import { platform } from "node:os";

type Opener = readonly [command: string, ...args: string[]];

const OPENERS: Partial<Record<NodeJS.Platform, Opener>> = {
  darwin: ["open"],
  win32: ["rundll32", "url.dll,FileProtocolHandler"],
};
const OTHER_OPENER: Opener = ["xdg-open"];

function ignoreFailure(): void {
  // The address is printed too, so the person can open it.
}

function openBrowser(address: string): void {
  const [command, ...args] = OPENERS[platform()] ?? OTHER_OPENER;
  const child = spawn(command, [...args, address], {
    detached: true,
    stdio: "ignore",
  });
  child.on("error", ignoreFailure);
  child.unref();
}

export { openBrowser };
