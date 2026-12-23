import type { Check, Finding } from "../../types.js";

/** Link text or URL words that point to a privacy policy, in several languages. */
const PRIVACY_PATTERN = /privacy|privacidad|privacidade|datenschutz|confidentialit|vie priv|privacy-policy|gdpr|cookie[- ]?policy/i;

/**
 * Flags a page with no visible link to a privacy policy. Most privacy laws
 * (GDPR, CCPA/CPRA, CalOPPA) expect the policy to be easy to find from the site.
 */
export const privacyPolicyLink: Check = {
  id: "privacy/privacy-policy-link",
  title: "Privacy policy is linked",
  module: "privacy",
  mode: "passive",
  run(snapshot, context) {
    const candidates = snapshot.links.filter((l) => PRIVACY_PATTERN.test(l.text) || PRIVACY_PATTERN.test(l.href));
    const visible = candidates.filter((l) => l.visible);
    if (visible.length > 0) return [];

    const collects = context.signals.collectsEmail || context.signals.hasPasswordField;
    const finding: Finding = {
      checkId: this.id,
      severity: collects ? "high" : "medium",
      title: candidates.length ? "Privacy policy link is hidden" : "No privacy policy link",
      detail: candidates.length
        ? "The page has a privacy link in its code, but it isn't visible to visitors."
        : `The page has no link to a privacy policy${collects ? ", yet it has a form that asks for an email address or password" : ""}. Privacy laws such as GDPR and California's CalOPPA expect the policy to be easy to find.`,
      evidence: candidates.slice(0, 3).map((l) => ({ kind: "link" as const, value: `${l.text || "(no text)"} -> ${l.href}` })),
      fix: "Add a visible link to your privacy policy in the footer of every page, and next to any form that collects personal data.",
    };
    return [finding];
  },
};
