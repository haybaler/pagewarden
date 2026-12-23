/**
 * Small, dependency-free helpers for "is this request first-party?".
 * The two-label suffix list covers the common cases; a full Public Suffix List
 * lookup is a v0.2 item.
 */
const TWO_LABEL_SUFFIXES = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "com.au", "net.au", "org.au", "co.nz", "co.jp",
  "com.br", "com.mx", "co.in", "co.za", "com.sg", "com.hk", "com.tr", "co.kr",
]);

export function siteDomainOf(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  if (labels.length <= 2) return labels.join(".");
  const lastTwo = labels.slice(-2).join(".");
  return TWO_LABEL_SUFFIXES.has(lastTwo) ? labels.slice(-3).join(".") : lastTwo;
}

/** True when host is the domain itself or any subdomain of it. */
export function hostMatches(host: string, domain: string): boolean {
  const h = host.toLowerCase();
  const d = domain.toLowerCase().replace(/^\./, "");
  return h === d || h.endsWith(`.${d}`);
}

export function isThirdParty(requestUrl: string, siteDomain: string): boolean {
  try {
    return siteDomainOf(new URL(requestUrl).hostname) !== siteDomain;
  } catch {
    return false;
  }
}
