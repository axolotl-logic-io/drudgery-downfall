import { createHash, X509Certificate } from "node:crypto";
import { readFile } from "node:fs/promises";
import { siteCertificatePath } from "./run-environment.mts";

async function chromiumCertificateArgument(): Promise<string> {
  const certificate = new X509Certificate(await readFile(siteCertificatePath()));
  const publicKey = certificate.publicKey.export({
    format: "der",
    type: "spki",
  });
  const pin = createHash("sha256").update(publicKey).digest("base64");
  return `--ignore-certificate-errors-spki-list=${pin}`;
}

export { chromiumCertificateArgument };
