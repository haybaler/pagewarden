import { hostMatches } from "../../domain.js";
import { TRACKERS, cookieVendor, type TrackerCategory, type TrackerRule } from "../../data/trackers.js";
import type { Check, Evidence, Finding, Severity, Snapshot } from "../../types.js";

const SEVERITY: Record<TrackerCategory, Severity> = {
  advertising: "high",
  "session-replay": "high",
  analytics: "medium",
  "tag-manager": "low",
};

export function matchTracker(requestUrl: string): TrackerRule | undefined {
  let url: URL;
  try {
    url = new URL(requestUrl);
  } catch {
    return undefined;
  }
  return TRACKERS.find(
    (rule) =>
      rule.hosts.some((h) => hostMatches(url.hostname, h)) &&
      (!rule.pathPrefix || url.pathname.startsWith(rule.pathPrefix)),
  );
}

/**
 * Google Consent Mode sends cookieless pings with gcs=G100 when consent is denied
 * by default. Those still reach Google, but they are a deliberate setup, so they
 * are reported at a lower severity with a note instead of as a plain tracker.
 */
function consentModeDenied(requestUrl: string): boolean {
  try {
    return new URL(requestUrl).searchParams.get("gcs") === "G100";
  } catch {
    return false;
  }
}

/**
 * Flags known ad, analytics and session-replay vendors that loaded or set
 * cookies before the visitor did anything. The render step never clicks, so
 * everything recorded happened before any consent could have been given.
 */
export const trackersBeforeConsent: Check = {
  id: "privacy/trackers-before-consent",
  title: "Trackers load before consent",
  module: "privacy",
  mode: "passive",
  run(snapshot: Snapshot, context) {
    const byVendor = new Map<string, { rule: TrackerRule; requests: string[]; cookies: string[]; consentMode: boolean }>();

    for (const request of snapshot.requests) {
      const rule = matchTracker(request.url);
      if (!rule) continue;
      const entry = byVendor.get(rule.vendor) ?? { rule, requests: [], cookies: [], consentMode: true };
      entry.requests.push(request.url);
      if (!consentModeDenied(request.url) && rule.vendor.startsWith("Google") && rule.category !== "tag-manager") {
        entry.consentMode = false;
      }
      if (!rule.vendor.startsWith("Google")) entry.consentMode = false;
      byVendor.set(rule.vendor, entry);
    }

    for (const cookie of snapshot.cookies) {
      const vendor = cookieVendor(cookie.name);
      if (!vendor) continue;
      const rule = TRACKERS.find((r) => r.vendor === vendor);
      if (!rule) continue;
      const entry = byVendor.get(vendor) ?? { rule, requests: [], cookies: [], consentMode: false };
      entry.cookies.push(`${cookie.name} (${cookie.domain})`);
      entry.consentMode = false;
      byVendor.set(vendor, entry);
    }

    const findings: Finding[] = [];
    for (const [vendor, { rule, requests, cookies, consentMode }] of byVendor) {
      let severity = SEVERITY[rule.category];
      const notes: string[] = [];
      if (consentMode && rule.vendor !== "Google Tag Manager" && cookies.length === 0) {
        severity = "low";
        notes.push("Requests carry Google Consent Mode's denied signal (gcs=G100) and set no cookies, which suggests a deliberate cookieless setup.");
      }
      if (context.signals.health && rule.category === "advertising") {
        notes.push("This page mentions patients, appointments or treatment. In the US, ad pixels on health sites draw extra regulatory attention.");
      }

      const evidence: Evidence[] = [
        ...requests.slice(0, 5).map((value) => ({ kind: "request" as const, value })),
        ...cookies.map((value) => ({ kind: "cookie" as const, value })),
        ...notes.map((value) => ({ kind: "note" as const, value })),
      ];
      if (requests.length > 5) evidence.push({ kind: "note", value: `${requests.length - 5} more requests to ${vendor} not shown.` });

      const what = [
        requests.length ? `made ${requests.length} request${requests.length === 1 ? "" : "s"}` : "",
        cookies.length ? `set ${cookies.length} cookie${cookies.length === 1 ? "" : "s"}` : "",
      ].filter(Boolean).join(" and ");

      findings.push({
        checkId: this.id,
        severity,
        title: `${vendor} (${rule.category.replace("-", " ")}) loads before consent`,
        detail: `${vendor} ${what} before the visitor clicked anything. Under GDPR and the ePrivacy rules in the EU and UK, and under several US state privacy laws, non-essential tracking generally needs consent or an opt-out first. Whether that applies depends on where this site's visitors are.`,
        evidence,
        fix: rule.category === "tag-manager"
          ? "Configure the tag manager so tags fire only after consent (for example with Google Consent Mode and a consent banner)."
          : `Load ${vendor} only after the visitor accepts the matching cookie category in your consent banner.`,
      });
    }

    const order: Severity[] = ["high", "medium", "low", "info"];
    return findings.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
  },
};
