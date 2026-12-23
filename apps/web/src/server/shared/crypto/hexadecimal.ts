// Bytes and SHA-256 digests written in hexadecimal, through Web Crypto so that
// they run in the proxy as well as in Node.
const ENCODER = new TextEncoder();
const HEXADECIMAL = 16;
const BYTE_HEX_DIGITS = 2;

// The bytes in lowercase hexadecimal, two digits each.
function hexadecimal(bytes: ArrayBuffer | Uint8Array): string {
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(HEXADECIMAL).padStart(BYTE_HEX_DIGITS, "0"),
  ).join("");
}

// The SHA-256 of the text's UTF-8 bytes, in hexadecimal. The site stores the
// tokens of emailed links in this form.
async function hexSha256(text: string): Promise<string> {
  return hexadecimal(
    await crypto.subtle.digest("SHA-256", ENCODER.encode(text)),
  );
}

export { hexadecimal, hexSha256 };
