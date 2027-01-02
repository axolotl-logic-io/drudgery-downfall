import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { isDevelopmentEnvironment, isPlaywrightBuild } from "@/server/shared/env.ts";
import { cliApprovalPolicy, securityHeaders } from "@/server/shared/security-headers.ts";
import { CLI_APPROVE_PATH, CLI_CALLBACK_HOST } from "@/shared/constants/cli.ts";

const NEXT_CACHE_WRAPPER = /next\/dist\/(?:esm\/)?server\/use-cache\/use-cache-wrapper\.js$/u;

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  headers(): ReturnType<NonNullable<NextConfig["headers"]>> {
    return Promise.resolve([
      {
        source: "/:path*",
        headers: securityHeaders(isDevelopmentEnvironment()),
      },
      {
        source: "/login/link",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      {
        source: CLI_APPROVE_PATH,
        headers: [cliApprovalPolicy(isDevelopmentEnvironment(), CLI_CALLBACK_HOST)],
      },
    ]);
  },
  redirects(): ReturnType<NonNullable<NextConfig["redirects"]>> {
    return Promise.resolve([
      { source: "/goals/new", destination: "/goals", permanent: true },
      { source: "/library", destination: "/goals", permanent: true },
      { source: "/grimoires/:path*", destination: "/goals/:path*", permanent: true },
      { source: "/badlands/:path*", destination: "/fight/:path*", permanent: true },
      { source: "/review", destination: "/", permanent: true },
      { source: "/signup", destination: "/login", permanent: true },
    ]);
  },
  cacheComponents: true,
  partialPrefetching: false,
  reactCompiler: true,
  // src/proxy.ts needs to tell a segment prefetch from a navigation.
  skipProxyUrlNormalize: true,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    globalNotFound: true,
    // On a slow connection, a stylesheet of its own waits behind the scripts.
    inlineCss: true,
    turbopackRustReactCompiler: true,
    instantInsights: { validationLevel: "manual-warning" },
  },
  turbopack: {
    rules: {
      "use-cache-wrapper.js": {
        condition: {
          all: ["foreign", { path: NEXT_CACHE_WRAPPER }],
        },
        loaders: ["./scripts/dependencies/patch-next-cache.mts"],
      },
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

if (isPlaywrightBuild()) {
  nextConfig.typescript = { ignoreBuildErrors: true };
  nextConfig.experimental = {
    ...nextConfig.experimental,
    turbopackSourceMaps: false,
  };
}

export default withNextIntl(nextConfig);
