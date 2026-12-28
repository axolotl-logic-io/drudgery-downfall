interface Header {
  readonly key: string;
  readonly value: string;
}

function contentPolicy(isDevelopment: boolean, formTargets: string): Header {
  // Next streams inline bootstrap scripts with the HTML.
  let scripts = "script-src 'self' 'unsafe-inline'";
  let connections = "connect-src 'self'";
  if (isDevelopment) {
    scripts += " 'unsafe-eval'";
    connections += " ws: wss:";
  }
  return {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      `form-action ${formTargets}`,
      "frame-ancestors 'none'",
      "object-src 'none'",
      scripts,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      connections,
      "worker-src 'self' blob:",
    ].join("; "),
  };
}

// next.config.ts imports this module. Next resolves @/ in the config but not in
// the modules it imports, so this one takes the host as an argument.
//
// Without JavaScript, the browser sends the form that approves the CLI, and the
// answer leads to the CLI on the person's own computer.
function cliApprovalPolicy(
  isDevelopment: boolean,
  callbackHost: string,
): Header {
  return contentPolicy(isDevelopment, `'self' http://${callbackHost}:*`);
}

function securityHeaders(isDevelopment: boolean): Header[] {
  return [
    contentPolicy(isDevelopment, "'self'"),
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "same-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
  ];
}

export { cliApprovalPolicy, securityHeaders };
