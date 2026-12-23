import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Refuses URLs that point at the scanning machine or a private network, so the
 * scanner can't be used to reach internal services. Tests pass allowLocal.
 */
export async function assertPublicHttpUrl(raw: string, allowLocal = false): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Not a valid URL: ${raw}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Only http and https URLs can be scanned, got ${url.protocol}`);
  }
  if (allowLocal) return url;

  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new Error(`Refusing to scan a local host: ${host}`);
  }
  let addresses: string[];
  try {
    addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
  } catch {
    throw new Error(`Couldn't find ${host}. Check the address and your connection.`);
  }
  for (const address of addresses) {
    if (isPrivateAddress(address)) {
      throw new Error(`Refusing to scan ${host}: it resolves to a private address (${address})`);
    }
  }
  return url;
}

export function isPrivateAddress(address: string): boolean {
  if (address.includes(":")) {
    const a = address.toLowerCase();
    return a === "::1" || a === "::" || a.startsWith("fc") || a.startsWith("fd") || a.startsWith("fe80") || a.startsWith("::ffff:127.") || a.startsWith("::ffff:10.") || a.startsWith("::ffff:192.168.");
  }
  const [a, b] = address.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}
