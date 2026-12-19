const ADDRESS_WORDS = /.{4}/gu;
const IPV6_SUFFIX_LENGTH = 24;
const clientAddresses = new Map<string, string>();

// Gives a test client a stable IPv6 address from the documentation range.
function testClientAddress(key: string = crypto.randomUUID()): string {
  const previous = clientAddresses.get(key);
  if (previous !== undefined) {
    return previous;
  }
  const suffix = crypto
    .randomUUID()
    .replaceAll("-", "")
    .slice(0, IPV6_SUFFIX_LENGTH);
  const words = Array.from(suffix.matchAll(ADDRESS_WORDS), ([word]) => word);
  const address = `2001:db8:${words.join(":")}`;
  clientAddresses.set(key, address);
  return address;
}

export { testClientAddress };
