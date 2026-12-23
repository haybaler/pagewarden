import type { Check } from "../types.js";
import { privacyPolicyLink } from "./privacy/privacy-policy-link.js";
import { trackersBeforeConsent } from "./privacy/trackers-before-consent.js";

/**
 * Every check the engine knows about. To add one, write a module that exports
 * a Check and list it here. See CONTRIBUTING.md.
 */
export const CHECKS: Check[] = [trackersBeforeConsent, privacyPolicyLink];
