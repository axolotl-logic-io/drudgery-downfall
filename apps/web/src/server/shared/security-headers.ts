interface Header {
  readonly key: string;
  readonly value: string;
}

function securityHeaders(isDevelopment: boolean): Header[] {
  // Next streams inline bootstrap scripts with the HTML.
  let scripts = "script-src 'self' 'unsafe-inline'";
  let connections = "connect-src 'self'";
  if (isDevelopment) {
    scripts += " 'unsafe-eval'";
    connections += " ws: wss:";
  }
  return [
    {
      key: "Content-Security-Policy",
      value: [
        "default-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'",
        scripts,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        connections,
        "worker-src 'self' blob:",
      ].join("; "),
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "same-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
  ];
}

export { securityHeaders };
