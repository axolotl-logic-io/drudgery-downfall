import type { DeviceKind } from "@/domain/features/analytics/usage-event.ts";

const TABLET = /iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/u;
const PHONE = /iPhone|iPod|Mobile|Windows Phone/u;

// Every iPad since 2019 says that it is a Mac, so it counts as a desktop.
function deviceKind(userAgent: string): DeviceKind {
  if (TABLET.test(userAgent)) {
    return "tablet";
  }
  return PHONE.test(userAgent) ? "phone" : "desktop";
}

// The order matters: Edge also names Chrome, and Chrome also names Safari.
const BROWSERS: readonly (readonly [string, RegExp])[] = [
  ["Edge", /Edg(?:e|A|iOS)?\/(?<version>\d+)/u],
  ["Opera", /OPR\/(?<version>\d+)/u],
  ["Samsung Internet", /SamsungBrowser\/(?<version>\d+)/u],
  ["Firefox", /(?:Firefox|FxiOS)\/(?<version>\d+)/u],
  ["Chrome", /(?:Chrome|CriOS)\/(?<version>\d+)/u],
  ["Safari", /Version\/(?<version>\d+).*Safari/u],
];

function browserName(userAgent: string): string {
  for (const [name, pattern] of BROWSERS) {
    const { version } = pattern.exec(userAgent)?.groups ?? {};
    if (version !== undefined) {
      return `${name} ${version}`;
    }
  }
  return "other";
}

export { browserName, deviceKind };
