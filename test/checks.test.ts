import assert from "node:assert/strict";
import { test } from "node:test";
import { privacyPolicyLink } from "../src/checks/privacy/privacy-policy-link.js";
import { trackersBeforeConsent, matchTracker } from "../src/checks/privacy/trackers-before-consent.js";
import { siteDomainOf } from "../src/domain.js";
import { runChecks } from "../src/engine.js";
import type { Check, SiteContext, Snapshot } from "../src/types.js";
import { isPrivateAddress } from "../src/url-guard.js";

function snapshot(partial: Partial<Snapshot> = {}): Snapshot {
  return {
    requestedUrl: "https://example.com/",
    finalUrl: "https://example.com/",
    title: "Example",
    html: "<html></html>",
    text: "",
    requests: [],
    cookies: [],
    links: [],
    headers: {},
    capturedAt: "2026-12-23T00:00:00.000Z",
    ...partial,
  };
}

function context(partial: Partial<SiteContext["signals"]> = {}): SiteContext {
  return {
    host: "example.com",
    siteDomain: "example.com",
    signals: { hasForms: false, collectsEmail: false, hasPasswordField: false, ecommerce: false, health: false, ...partial },
    verifiedOwner: false,
  };
}

const req = (url: string) => ({ url, method: "GET", resourceType: "script", startedAtMs: 10 });

test("matches tracker hosts and paths", () => {
  assert.equal(matchTracker("https://connect.facebook.net/en_US/fbevents.js")?.vendor, "Meta Pixel");
  assert.equal(matchTracker("https://www.facebook.com/tr?id=1")?.vendor, "Meta Pixel");
  assert.equal(matchTracker("https://www.facebook.com/somepage"), undefined);
  assert.equal(matchTracker("https://region1.google-analytics.com/g/collect")?.vendor, "Google Analytics");
  assert.equal(matchTracker("https://notgoogle-analytics.com/x"), undefined);
});

test("flags an ad pixel before consent as high", () => {
  const findings = trackersBeforeConsent.run(snapshot({ requests: [req("https://connect.facebook.net/en_US/fbevents.js")] }), context()) as ReturnType<typeof trackersBeforeConsent.run> & unknown[];
  assert.equal(findings.length, 1);
  assert.equal(findings[0].severity, "high");
  assert.match(findings[0].title, /Meta Pixel/);
});

test("counts tracker cookies as evidence", () => {
  const findings = trackersBeforeConsent.run(
    snapshot({ cookies: [{ name: "_ga", domain: ".example.com", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" }] }),
    context(),
  ) as any[];
  assert.equal(findings.length, 1);
  assert.equal(findings[0].evidence[0].kind, "cookie");
});

test("Google Consent Mode denied pings are low severity", () => {
  const findings = trackersBeforeConsent.run(
    snapshot({ requests: [req("https://www.google-analytics.com/g/collect?v=2&gcs=G100&tid=G-1")] }),
    context(),
  ) as any[];
  assert.equal(findings[0].severity, "low");
});

test("adds a health note for ad pixels on health sites", () => {
  const findings = trackersBeforeConsent.run(snapshot({ requests: [req("https://bat.bing.com/bat.js")] }), context({ health: true })) as any[];
  assert.ok(findings[0].evidence.some((e: any) => /patients/.test(e.value)));
});

test("no trackers, no findings", () => {
  const findings = trackersBeforeConsent.run(snapshot({ requests: [req("https://example.com/app.js")] }), context()) as any[];
  assert.equal(findings.length, 0);
});

test("privacy link present passes, missing fails", () => {
  const ok = privacyPolicyLink.run(snapshot({ links: [{ text: "Privacy", href: "https://example.com/privacy", visible: true }] }), context()) as any[];
  assert.equal(ok.length, 0);
  const missing = privacyPolicyLink.run(snapshot(), context({ collectsEmail: true })) as any[];
  assert.equal(missing.length, 1);
  assert.equal(missing[0].severity, "high");
});

test("engine skips active checks without verified ownership", async () => {
  const active: Check = { id: "test/active", title: "Active", module: "ai-security", mode: "active", run: () => { throw new Error("should not run"); } };
  const report = await runChecks(snapshot(), context(), [active]);
  assert.equal(report.findings.length, 0);
  assert.equal(report.skipped[0].checkId, "test/active");
});

test("site domain and private address helpers", () => {
  assert.equal(siteDomainOf("www.shop.example.co.uk"), "example.co.uk");
  assert.equal(siteDomainOf("cdn.example.com"), "example.com");
  assert.ok(isPrivateAddress("10.0.0.5"));
  assert.ok(isPrivateAddress("192.168.1.1"));
  assert.ok(!isPrivateAddress("93.184.216.34"));
});
