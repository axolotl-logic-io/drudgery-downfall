// The address as it is stored: without surrounding whitespace, in lower
// case. Addresses differing only in these are one address here, though the
// part before the @ may be case-sensitive by the standard; no common mail
// service treats it so.
function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export { normalizeEmail };
