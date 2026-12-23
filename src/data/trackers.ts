/**
 * Known tracking vendors, matched by request host (the domain or any subdomain)
 * and, where a vendor shares a domain with non-tracking traffic, by path.
 * Keep entries small and well known; v0.2 grows this list with Exa lookups.
 */
export type TrackerCategory = "advertising" | "analytics" | "session-replay" | "tag-manager";

export interface TrackerRule {
  vendor: string;
  category: TrackerCategory;
  hosts: string[];
  /** Optional path prefix the request must start with. */
  pathPrefix?: string;
}

export const TRACKERS: TrackerRule[] = [
  { vendor: "Google Analytics", category: "analytics", hosts: ["google-analytics.com", "analytics.google.com"] },
  { vendor: "Google Tag Manager", category: "tag-manager", hosts: ["googletagmanager.com"] },
  { vendor: "Google Ads", category: "advertising", hosts: ["doubleclick.net", "googleadservices.com", "googlesyndication.com"] },
  { vendor: "Meta Pixel", category: "advertising", hosts: ["connect.facebook.net"] },
  { vendor: "Meta Pixel", category: "advertising", hosts: ["facebook.com"], pathPrefix: "/tr" },
  { vendor: "TikTok Pixel", category: "advertising", hosts: ["analytics.tiktok.com"] },
  { vendor: "LinkedIn Insight Tag", category: "advertising", hosts: ["snap.licdn.com", "px.ads.linkedin.com"] },
  { vendor: "X (Twitter) Pixel", category: "advertising", hosts: ["static.ads-twitter.com", "analytics.twitter.com"] },
  { vendor: "Microsoft Advertising (UET)", category: "advertising", hosts: ["bat.bing.com"] },
  { vendor: "Pinterest Tag", category: "advertising", hosts: ["ct.pinterest.com"] },
  { vendor: "Snap Pixel", category: "advertising", hosts: ["sc-static.net", "tr.snapchat.com"] },
  { vendor: "Reddit Pixel", category: "advertising", hosts: ["alb.reddit.com"] },
  { vendor: "The Trade Desk", category: "advertising", hosts: ["adsrvr.org"] },
  { vendor: "Criteo", category: "advertising", hosts: ["criteo.com", "criteo.net"] },
  { vendor: "Hotjar", category: "session-replay", hosts: ["hotjar.com", "hotjar.io"] },
  { vendor: "Microsoft Clarity", category: "session-replay", hosts: ["clarity.ms"] },
  { vendor: "FullStory", category: "session-replay", hosts: ["fullstory.com"] },
  { vendor: "Mouseflow", category: "session-replay", hosts: ["mouseflow.com"] },
  { vendor: "HubSpot", category: "analytics", hosts: ["hs-scripts.com", "hs-analytics.net", "hs-banner.com"] },
  { vendor: "Segment", category: "analytics", hosts: ["cdn.segment.com", "api.segment.io"] },
  { vendor: "Mixpanel", category: "analytics", hosts: ["mxpnl.com", "api-js.mixpanel.com"] },
  { vendor: "Amplitude", category: "analytics", hosts: ["cdn.amplitude.com", "api2.amplitude.com"] },
  { vendor: "Heap", category: "analytics", hosts: ["heapanalytics.com"] },
  { vendor: "PostHog", category: "analytics", hosts: ["i.posthog.com"] },
];

/** Cookie names set by common trackers, matched as exact names or prefixes ending in "*". */
export const TRACKER_COOKIES: { pattern: string; vendor: string }[] = [
  { pattern: "_ga", vendor: "Google Analytics" },
  { pattern: "_ga_*", vendor: "Google Analytics" },
  { pattern: "_gid", vendor: "Google Analytics" },
  { pattern: "_gcl_*", vendor: "Google Ads" },
  { pattern: "_fbp", vendor: "Meta Pixel" },
  { pattern: "_fbc", vendor: "Meta Pixel" },
  { pattern: "_ttp", vendor: "TikTok Pixel" },
  { pattern: "_uetsid", vendor: "Microsoft Advertising (UET)" },
  { pattern: "_uetvid", vendor: "Microsoft Advertising (UET)" },
  { pattern: "_hj*", vendor: "Hotjar" },
  { pattern: "_clck", vendor: "Microsoft Clarity" },
  { pattern: "_clsk", vendor: "Microsoft Clarity" },
  { pattern: "li_fat_id", vendor: "LinkedIn Insight Tag" },
  { pattern: "_pin_unauth", vendor: "Pinterest Tag" },
  { pattern: "_scid", vendor: "Snap Pixel" },
  { pattern: "hubspotutk", vendor: "HubSpot" },
];

export function cookieVendor(name: string): string | undefined {
  for (const { pattern, vendor } of TRACKER_COOKIES) {
    if (pattern.endsWith("*") ? name.startsWith(pattern.slice(0, -1)) : name === pattern) return vendor;
  }
  return undefined;
}
