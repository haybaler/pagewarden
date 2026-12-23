/**
 * Core types shared by the render step, the context step, every check module
 * and the reporters. A check module only ever sees a Snapshot and a SiteContext,
 * never the browser, so new checks can't change how pages are loaded.
 */

export type Severity = "high" | "medium" | "low" | "info";

/** One network request the page made while loading, before any interaction. */
export interface RequestRecord {
  url: string;
  method: string;
  resourceType: string;
  /** Milliseconds after navigation started. */
  startedAtMs: number;
  status?: number;
  failed?: boolean;
}

export interface CookieRecord {
  name: string;
  domain: string;
  path: string;
  expires: number;
  httpOnly: boolean;
  secure: boolean;
  sameSite: string;
}

export interface LinkRecord {
  text: string;
  href: string;
  visible: boolean;
}

/** Everything the render step captured. Checks read this and nothing else. */
export interface Snapshot {
  requestedUrl: string;
  finalUrl: string;
  status?: number;
  title: string;
  /** The page's HTML after scripts ran. */
  html: string;
  /** Visible text of the page, trimmed. */
  text: string;
  requests: RequestRecord[];
  cookies: CookieRecord[];
  links: LinkRecord[];
  /** Response headers of the main document, lower-cased names. */
  headers: Record<string, string>;
  screenshotPath?: string;
  htmlPath?: string;
  capturedAt: string;
}

/** What kind of site this is, so checks can decide what matters. */
export interface SiteContext {
  host: string;
  /** Best guess at the registrable domain (example.co.uk, example.com). */
  siteDomain: string;
  signals: {
    hasForms: boolean;
    collectsEmail: boolean;
    hasPasswordField: boolean;
    ecommerce: boolean;
    health: boolean;
  };
  /** One-sentence description from Exa, when an API key is set. */
  summary?: string;
  /** True only after the user proves they own the domain (v0.5). */
  verifiedOwner: boolean;
}

export interface Evidence {
  kind: "request" | "cookie" | "link" | "note";
  value: string;
}

export interface Finding {
  checkId: string;
  severity: Severity;
  title: string;
  detail: string;
  evidence: Evidence[];
  fix?: string;
  references?: { title: string; url: string }[];
}

/**
 * A check module. Passive checks only read what any visitor's browser already
 * received and may run on any public URL. Active checks send test input and
 * the engine runs them only on a domain the user has verified they own.
 */
export interface Check {
  id: string;
  title: string;
  module: "privacy" | "accessibility" | "ai-security";
  mode: "passive" | "active";
  run(snapshot: Snapshot, context: SiteContext): Finding[] | Promise<Finding[]>;
}

export interface ScanReport {
  tool: { name: string; version: string };
  scannedAt: string;
  url: string;
  finalUrl: string;
  context: SiteContext;
  summary: Record<Severity, number>;
  findings: Finding[];
  skipped: { checkId: string; reason: string }[];
  artifacts: { screenshot?: string; html?: string };
}
